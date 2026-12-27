import { countCohort } from '@/lib/server/counts'
import { invalidRequest, jsonResponse, serviceUnavailable } from '@/lib/server/http'
import { InvalidRequestError } from '@/lib/server/validation'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return invalidRequest([{ path: 'request', message: 'Body must be valid JSON.' }])
  }

  try {
    return jsonResponse(countCohort(body))
  } catch (error) {
    if (error instanceof InvalidRequestError) {
      return invalidRequest(error.issues)
    }
    console.error('Count evaluation failed', error)
    return serviceUnavailable()
  }
}
