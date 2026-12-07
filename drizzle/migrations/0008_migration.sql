CREATE OR REPLACE FUNCTION public.can_decide_contract(_user_id uuid, _tipo text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = _user_id
      AND p.is_active
      AND NOT p.is_deleted
      AND (
        EXISTS (
          SELECT 1 FROM auth.users u
          WHERE u.id = p.id
            AND lower(u.email) = 'vanessa@motormac.com.br'
            AND u.email_confirmed_at IS NOT NULL
        )
        OR (
          public.has_role(p.id, 'owner')
          AND _tipo IN (
            'Contrato novo sem documento físico',
            'Retificação de saldo de contrato',
            'Retificação'
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_decide_contract(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_decide_contract(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.contract_director_action(_card_id uuid, _action text, _motivo text DEFAULT '')
RETURNS public.kanban_cards
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.kanban_cards;
  actor uuid := auth.uid();
  author text;
  at timestamptz := now();
  log_text text;
  director boolean;
  staff boolean;
  authority text;
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação exigida';
  END IF;

  SELECT full_name INTO author
  FROM public.profiles
  WHERE id = actor AND is_active AND NOT is_deleted;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil inativo ou indisponível';
  END IF;

  director := EXISTS(
    SELECT 1 FROM auth.users
    WHERE id = actor
      AND lower(email) = 'vanessa@motormac.com.br'
      AND email_confirmed_at IS NOT NULL
  );
  staff := public.has_role(actor, 'buyer') OR public.has_role(actor, 'admin') OR public.has_role(actor, 'owner');

  IF _action IN ('enviar', 'apollo') AND (NOT staff OR public.has_role(actor, 'auditor') OR public.has_role(actor, 'aprovador')) THEN
    RAISE EXCEPTION 'Ação exclusiva da equipe de Compras';
  END IF;
  IF _action IN ('aprovar', 'rejeitar') AND NOT director AND NOT public.has_role(actor, 'owner') THEN
    RAISE EXCEPTION 'Decisão exclusiva da Diretoria';
  END IF;

  SELECT * INTO c FROM public.kanban_cards WHERE id = _card_id FOR UPDATE;
  IF NOT FOUND OR c.kind <> 'contratos' THEN
    RAISE EXCEPTION 'Ação exclusiva de Contratos';
  END IF;

  IF _action = 'enviar' THEN
    IF c.status <> 'solicitacoes_abertas' THEN
      RAISE EXCEPTION 'Contrato deve estar em Solicitações abertas';
    END IF;
    IF nullif(trim(c.data->>'objeto'), '') IS NULL OR nullif(trim(c.data->>'razaoSocial'), '') IS NULL OR nullif(trim(c.data->>'nomeGestor'), '') IS NULL THEN
      RAISE EXCEPTION 'Preencha objeto, razão social e gestor do contrato';
    END IF;
    IF nullif(trim(coalesce(c.requester_email, c.data->>'email')), '') IS NULL OR nullif(trim(c.data->>'telefone'), '') IS NULL THEN
      RAISE EXCEPTION 'Preencha e-mail e telefone do solicitante';
    END IF;
    IF c.data->>'tipo' IN ('Aditivo', 'Retificação', 'Aditivo de contrato', 'Retificação de saldo de contrato') AND nullif(trim(c.data->>'contratoAnterior'), '') IS NULL THEN
      RAISE EXCEPTION 'Número do contrato anterior obrigatório';
    END IF;
    c.status := 'aguardando_aprovacao';
    c.data := c.data || jsonb_build_object(
      'fluxo_contrato_diretoria', true,
      'aprovacao_diretoria', true,
      'diretoria_email', 'vanessa@motormac.com.br',
      'contrato_enviado_diretoria_em', at,
      'contrato_comprador_id', actor
    );
    c.buyer_name := coalesce(nullif(c.buyer_name, ''), author);
    c.assigned_to := coalesce(c.assigned_to, actor);
    log_text := 'Contrato enviado para Aprovação da Diretoria por ' || coalesce(author, 'Comprador');
  ELSIF _action IN ('aprovar', 'rejeitar') THEN
    IF NOT public.can_decide_contract(actor, c.data->>'tipo') THEN
      RAISE EXCEPTION 'Decisão exclusiva da Diretoria';
    END IF;
    IF c.status <> 'aguardando_aprovacao' OR c.data->>'aprovacao_diretoria' IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Contrato não está aguardando Aprovação da Diretoria';
    END IF;
    authority := CASE WHEN director THEN 'Diretoria' ELSE 'Desenvolvedor' END;
    IF _action = 'aprovar' THEN
      c.status := 'pedidos_gerados';
      c.ready_for_apollo_integration := true;
      c.approver_id := actor;
      c.approver_name := author;
      c.data := c.data || jsonb_build_object(
        'contrato_aprovado_diretoria_em', at,
        'contrato_lancado_apollo', false,
        'contrato_decisao_autoridade', authority
      );
      IF director THEN
        log_text := 'Contrato aprovado pela Diretoria (vanessa@motormac.com.br) em ' || to_char(at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI:SS');
      ELSE
        log_text := 'Contrato aprovado pelo Desenvolvedor (' || author || ') em ' || to_char(at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI:SS');
      END IF;
    ELSE
      IF nullif(trim(_motivo), '') IS NULL THEN
        RAISE EXCEPTION 'Justificativa de rejeição obrigatória';
      END IF;
      c.status := 'solicitacoes_abertas';
      c.data := c.data || jsonb_build_object(
        'aprovacao_diretoria', false,
        'contrato_rejeitado_diretoria_em', at,
        'contrato_rejeicao_motivo', trim(_motivo),
        'contrato_decisao_autoridade', authority
      );
      IF director THEN
        log_text := 'Contrato rejeitado pela Diretoria (vanessa@motormac.com.br). Motivo: ' || trim(_motivo);
      ELSE
        log_text := 'Contrato rejeitado pelo Desenvolvedor (' || author || '). Motivo: ' || trim(_motivo);
      END IF;
    END IF;
  ELSIF _action = 'apollo' THEN
    IF c.status <> 'pedidos_gerados' THEN
      RAISE EXCEPTION 'Contrato deve estar em Pedidos Gerados';
    END IF;
    IF c.data->>'contrato_lancado_apollo' = 'true' THEN
      RETURN c;
    END IF;
    c.data := c.data || jsonb_build_object('contrato_lancado_apollo', true, 'contrato_lancado_apollo_em', at);
    log_text := 'Contrato lançado no Linx Apollo pelo comprador ' || coalesce(author, 'Comprador') || ' em ' || to_char(at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI:SS');
  ELSE
    RAISE EXCEPTION 'Ação de contrato inválida';
  END IF;

  UPDATE public.kanban_cards
  SET status = c.status,
      data = c.data,
      buyer_name = c.buyer_name,
      assigned_to = c.assigned_to,
      ready_for_apollo_integration = c.ready_for_apollo_integration,
      approver_id = c.approver_id,
      approver_name = c.approver_name,
      observations = coalesce(c.observations, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('at', at, 'author', coalesce(author, authority), 'text', log_text)
      )
  WHERE id = c.id
  RETURNING * INTO c;
  RETURN c;
END
$$;

REVOKE ALL ON FUNCTION public.contract_director_action(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contract_director_action(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_contract_director_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  required_director boolean;
BEGIN
  IF NEW.kind <> 'contratos' THEN
    RETURN NEW;
  END IF;
  required_director := NEW.data->>'fluxo_contrato_diretoria' = 'true';
  IF TG_OP = 'UPDATE' THEN
    required_director := coalesce(required_director, false) OR OLD.data->>'fluxo_contrato_diretoria' = 'true';
    IF OLD.data->>'fluxo_contrato_diretoria' = 'true' AND NEW.data->>'fluxo_contrato_diretoria' IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Fluxo de Contratos da Diretoria não pode ser removido';
    END IF;
  END IF;

  IF coalesce(required_director, false) AND NEW.status IN ('pedidos_gerados', 'cotacoes_aprovadas') THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Contrato exige aprovação da Diretoria ou do Desenvolvedor autorizado';
    END IF;
    IF OLD.status IS DISTINCT FROM NEW.status AND (
      OLD.status <> 'aguardando_aprovacao'
      OR NOT public.can_decide_contract(auth.uid(), coalesce(NEW.data->>'tipo', ''))
    ) THEN
      RAISE EXCEPTION 'Contrato exige aprovação da Diretoria ou do Desenvolvedor autorizado';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE'
    AND coalesce(required_director, false)
    AND OLD.status = 'aguardando_aprovacao'
    AND NEW.status <> OLD.status
    AND NOT public.can_decide_contract(auth.uid(), coalesce(NEW.data->>'tipo', '')) THEN
    RAISE EXCEPTION 'Decisão exclusiva da Diretoria ou do Desenvolvedor autorizado';
  END IF;
  RETURN NEW;
END
$$;