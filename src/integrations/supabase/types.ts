export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      approver_settings: {
        Row: {
          created_at: string
          departments: string[]
          teto_alcada: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          departments?: string[]
          teto_alcada?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          departments?: string[]
          teto_alcada?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      buyer_applications: {
        Row: {
          checklist_types: string[]
          cpf: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string
          full_name: string
          id: string
          phone: string
          requested_ceiling: number | null
          requested_departments: string[]
          status: Database["public"]["Enums"]["application_status"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          checklist_types?: string[]
          cpf: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email: string
          full_name: string
          id?: string
          phone: string
          requested_ceiling?: number | null
          requested_departments?: string[]
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string | null
        }
        Update: {
          checklist_types?: string[]
          cpf?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string
          requested_ceiling?: number | null
          requested_departments?: string[]
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string | null
        }
        Relationships: []
      }
      card_message_reads: {
        Row: {
          card_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          card_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_message_reads_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "kanban_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_message_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_message_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      card_messages: {
        Row: {
          body: string
          buyer_name: string | null
          card_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_email: string
          sender_id: string
          sender_name: string
          sender_phone: string
          sender_role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          buyer_name?: string | null
          card_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_email?: string
          sender_id: string
          sender_name?: string
          sender_phone?: string
          sender_role?: string
          updated_at?: string
        }
        Update: {
          body?: string
          buyer_name?: string | null
          card_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_email?: string
          sender_id?: string
          sender_name?: string
          sender_phone?: string
          sender_role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_messages_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "kanban_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      card_status_events: {
        Row: {
          card_id: string
          changed_at: string
          changed_by: string | null
          from_status: Database["public"]["Enums"]["card_status"] | null
          id: number
          to_status: Database["public"]["Enums"]["card_status"]
        }
        ComputedFields: never
        Insert: {
          card_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["card_status"] | null
          id?: never
          to_status: Database["public"]["Enums"]["card_status"]
        }
        Update: {
          card_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["card_status"] | null
          id?: never
          to_status?: Database["public"]["Enums"]["card_status"]
        }
        Relationships: [
          {
            foreignKeyName: "card_status_events_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "kanban_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_buyer_rotation: {
        Row: {
          counter: number
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          counter?: number
          id?: number
          updated_at?: string
        }
        Update: {
          counter?: number
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          code: number
          created_at: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: number
          created_at?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: number
          created_at?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_settings: {
        Row: {
          id: boolean
          mode: string
          smtp_host: string | null
          smtp_password: string | null
          smtp_port: number | null
          smtp_user: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          mode?: string
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          mode?: string
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      kanban_cards: {
        Row: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approver_id?: string | null
          approver_name?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          buyer_assigned_at?: string | null
          buyer_name?: string | null
          codigo_raiz?: string | null
          codigo_unico?: string | null
          created_at?: string
          data?: NonNullable<Json>
          empresa?: string | null
          id?: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx?: string | null
          observations?: NonNullable<Json>
          order_number?: string | null
          ready_for_apollo_integration?: boolean
          requester_email?: string | null
          requester_id?: string | null
          requester_name?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          status_changed_at?: string
          summary?: string | null
          suppliers?: NonNullable<Json>
          title: string
          unidade?: string | null
          updated_at?: string
        }
        Update: {
          approver_id?: string | null
          approver_name?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          buyer_assigned_at?: string | null
          buyer_name?: string | null
          codigo_raiz?: string | null
          codigo_unico?: string | null
          created_at?: string
          data?: NonNullable<Json>
          empresa?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx?: string | null
          observations?: NonNullable<Json>
          order_number?: string | null
          ready_for_apollo_integration?: boolean
          requester_email?: string | null
          requester_id?: string | null
          requester_name?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          status_changed_at?: string
          summary?: string | null
          suppliers?: NonNullable<Json>
          title?: string
          unidade?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      market_cache: {
        Row: {
          fetched_at: string
          key: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          key: string
          payload: NonNullable<Json>
        }
        Update: {
          fetched_at?: string
          key?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      material_buyer_overrides: {
        Row: {
          buyer_name: string
          codigo: string
          updated_at: string
          updated_by: string | null
          updated_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_name: string
          codigo: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Update: {
          buyer_name?: string
          codigo?: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Relationships: []
      }
      material_buyer_suggestions: {
        Row: {
          codigos: string[]
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decided_by_name: string | null
          id: string
          motivo: string | null
          status: string
          suggested_by: string
          suggested_by_name: string | null
          to_buyer: string
        }
        ComputedFields: never
        Insert: {
          codigos: string[]
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_by_name?: string | null
          id?: string
          motivo?: string | null
          status?: string
          suggested_by?: string
          suggested_by_name?: string | null
          to_buyer: string
        }
        Update: {
          codigos?: string[]
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_by_name?: string | null
          id?: string
          motivo?: string | null
          status?: string
          suggested_by?: string
          suggested_by_name?: string | null
          to_buyer?: string
        }
        Relationships: []
      }
      origins: {
        Row: {
          code: number
          created_at: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: number
          created_at?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: number
          created_at?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          cpf: string | null
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          deactivated_by_name: string | null
          deleted_at: string | null
          deleted_by: string | null
          deleted_by_name: string | null
          email: string | null
          force_logout_at: string | null
          full_name: string | null
          id: string
          is_active: boolean
          is_deleted: boolean
          original_email: string | null
          original_full_name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivated_by_name?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          email?: string | null
          force_logout_at?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          is_deleted?: boolean
          original_email?: string | null
          original_full_name?: string | null
          phone?: string | null
        }
        Update: {
          cpf?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivated_by_name?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          email?: string | null
          force_logout_at?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          is_deleted?: boolean
          original_email?: string | null
          original_full_name?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      quotation_lots: {
        Row: {
          child_id: string
          created_at: string
          created_by: string
          id: string
          item_indices: number[]
          numero: number
          parent_id: string
          total_items: number
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          created_by: string
          id?: string
          item_indices: number[]
          numero: number
          parent_id: string
          total_items: number
        }
        Update: {
          child_id?: string
          created_at?: string
          created_by?: string
          id?: string
          item_indices?: number[]
          numero?: number
          parent_id?: string
          total_items?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_lots_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: true
            referencedRelation: "kanban_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_lots_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "kanban_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      sectoral_material_flags: {
        Row: {
          autorizado: boolean
          codigo: string
          updated_at: string
          updated_by: string | null
          updated_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          autorizado?: boolean
          codigo: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Update: {
          autorizado?: boolean
          codigo?: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Relationships: []
      }
      user_audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          actor_user_name: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_user_email: string | null
          target_user_id: string | null
          target_user_name: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          actor_user_name?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_user_email?: string | null
          target_user_id?: string | null
          target_user_name?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          actor_user_name?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_user_email?: string | null
          target_user_id?: string | null
          target_user_name?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_directory: {
        Row: {
          email: string | null
          full_name: string | null
          id: string | null
          is_active: boolean | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          full_name?: string | null
          id?: string | null
          is_active?: boolean | null
        }
        Update: {
          email?: string | null
          full_name?: string | null
          id?: string | null
          is_active?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      append_quotation_attachments: {
        Args: { _card_id: string; _files: Json }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      append_requester_file: {
        Args: { _card_id: string; _file: Json }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_kanban_card: {
        Args: {
          _card_id: string
          _justificativa: string
          _selected_supplier_id: string
        }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assign_contract_buyer: { Args: { _buyers: string[] }; Returns: string }
      can_access_card_messages: { Args: { _card_id: string }; Returns: boolean }
      can_decide_contract: {
        Args: { _tipo: string; _user_id: string }
        Returns: boolean
      }
      can_read_invoice_document: { Args: { _path: string }; Returns: boolean }
      contract_director_action: {
        Args: { _action: string; _card_id: string; _motivo?: string }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_quotation_lot: {
        Args: { _indices: number[]; _parent_id: string }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_quotation_lot: {
        Args: {
          _action: string
          _child_id: string
          _justificativa?: string
          _supplier_id?: string
        }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      discard_quotation_lot: {
        Args: { _child_id: string; _motivo: string }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gerar_codigo_unico: { Args: Record<PropertyKey, never>; Returns: string }
      get_profile_pii: {
        Args: { _user_id: string }
        Returns: {
          cpf: string
          phone: string
        }[]
      }
      has_approver_for_department: { Args: { _dept: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_platform_buyers: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
        }[]
      }
      list_profiles_with_pii: {
        Args: Record<PropertyKey, never>
        Returns: {
          cpf: string
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          is_deleted: boolean
          phone: string
        }[]
      }
      mark_profile_deleted: {
        Args: { _actor: string; _actor_name: string; _target: string }
        Returns: undefined
      }
      my_unread_message_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          buyer_name: string
          card_id: string
          i_sent: boolean
          unread: number
        }[]
      }
      reject_kanban_card: {
        Args: { _card_id: string; _motivo: string }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_user_active: {
        Args: {
          _active: boolean
          _actor: string
          _actor_name: string
          _target: string
        }
        Returns: undefined
      }
      submit_quotation_lot: {
        Args: { _child_id: string }
        Returns: {
          approver_id: string | null
          approver_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          buyer_assigned_at: string | null
          buyer_name: string | null
          codigo_raiz: string | null
          codigo_unico: string | null
          created_at: string
          data: NonNullable<Json>
          empresa: string | null
          id: string
          kind: Database["public"]["Enums"]["card_kind"]
          numero_pedido_linx: string | null
          observations: NonNullable<Json>
          order_number: string | null
          ready_for_apollo_integration: boolean
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          status: Database["public"]["Enums"]["card_status"]
          status_changed_at: string
          summary: string | null
          suppliers: NonNullable<Json>
          title: string
          unidade: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "kanban_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "buyer"
        | "owner"
        | "solicitante"
        | "aprovador"
        | "auditor"
        | "comprador_setorial"
      application_status: "pending" | "approved" | "rejected"
      card_kind: "compras" | "contratos" | "frete" | "materiais"
      card_status:
        | "solicitacoes_abertas"
        | "em_cotacao"
        | "aguardando_aprovacao"
        | "cotacoes_rejeitadas"
        | "cotacoes_aprovadas"
        | "pedidos_gerados"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "buyer",
        "owner",
        "solicitante",
        "aprovador",
        "auditor",
        "comprador_setorial",
      ],
      application_status: ["pending", "approved", "rejected"],
      card_kind: ["compras", "contratos", "frete", "materiais"],
      card_status: [
        "solicitacoes_abertas",
        "em_cotacao",
        "aguardando_aprovacao",
        "cotacoes_rejeitadas",
        "cotacoes_aprovadas",
        "pedidos_gerados",
      ],
    },
  },
} as const
