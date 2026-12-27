import { NextResponse } from 'next/server'
import type { ApiError } from '@/lib/api/types'
import type { ValidationIssue } from './validation'

const NO_STORE = { 'Cache-Control': 'no-store' }

export function jsonResponse<T>(body: T, init?: { status?: number; cacheControl?: string }) {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: init?.cacheControl ? { 'Cache-Control': init.cacheControl } : NO_STORE,
  })
}

export function invalidRequest(issues: ValidationIssue[]) {
  const body: ApiError = {
    error: {
      code: 'invalid_request',
      message: 'The request does not match the contract.',
      issues,
    },
  }
  return jsonResponse(body, { status: 400 })
}

export function serviceUnavailable(message = 'The counting service is unavailable. No count was released.') {
  const body: ApiError = {
    error: {
      code: 'service_unavailable',
      message,
    },
  }
  return jsonResponse(body, { status: 503 })
}
