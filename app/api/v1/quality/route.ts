import { jsonResponse, serviceUnavailable } from '@/lib/server/http'
import { getReferenceQualityReport } from '@/lib/server/quality'

export async function GET() {
  try {
    return jsonResponse(getReferenceQualityReport(), {
      cacheControl: 'public, max-age=300, stale-while-revalidate=600',
    })
  } catch {
    return serviceUnavailable('The quality report is unavailable.')
  }
}
