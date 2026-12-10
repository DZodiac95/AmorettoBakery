import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof HttpErrorResponse)) return fallback;
  if (err.status === 0) return 'The server is not reachable.';
  const problem = err.error as { detail?: string; title?: string; errors?: Record<string, string[]> } | null;
  const firstError = problem?.errors ? Object.values(problem.errors).flat()[0] : undefined;
  return problem?.detail ?? firstError ?? fallback;
}
