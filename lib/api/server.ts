import { connection } from 'next/server'
import { ApiRequestError, createApiClient, type ApiClient, type ProblemCode } from './client'

export type Loaded<T> = { ok: true; data: T } | { ok: false; problem: ProblemCode }

/**
 * The only way pages reach the backend. It runs on the server for every request, so pages never show data saved at
 * build time and the backend's address never reaches the browser. A backend failure is returned, not thrown, so the
 * page can explain it.
 */
export async function loadFromApi<T>(load: (api: ApiClient) => Promise<T>): Promise<Loaded<T>> {
  await connection()
  try {
    return { ok: true, data: await load(createApiClient(process.env.API_URL || 'http://localhost:8000')) }
  } catch (error) {
    if (error instanceof ApiRequestError) return { ok: false, problem: error.code }
    throw error
  }
}
