type RegisteredUser = { id: string; is_deleted?: boolean | null };

// Administration is managed separately, never as the user's operational profile.
export function perfilOperacional(roles: readonly string[]): string {
  return ["owner", "aprovador", "buyer", "comprador_setorial", "solicitante", "auditor"]
    .find((role) => roles.includes(role)) ?? "";
}

// Pending and confirmed removals also hide stale list responses.
export function usuariosNaoExcluidos<T extends RegisteredUser>(rows: T[], removed: ReadonlySet<string>): T[] {
  return rows.filter((row) => !row.is_deleted && !removed.has(row.id));
}

export function restaurarUsuario<T extends RegisteredUser>(rows: T[], row: T, index: number): T[] {
  if (row.is_deleted || rows.some((current) => current.id === row.id)) return rows;
  const restored = [...rows];
  restored.splice(Math.min(Math.max(index, 0), restored.length), 0, row);
  return restored;
}