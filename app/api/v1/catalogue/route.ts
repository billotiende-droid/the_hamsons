import { getReferenceCatalogue } from '@/lib/server/catalogue'
import { jsonResponse, serviceUnavailable } from '@/lib/server/http'

export async function GET() {
  try {
    return jsonResponse(getReferenceCatalogue(), { cacheControl: 'public, max-age=300, stale-while-revalidate=600' })
  } catch {
    return serviceUnavailable('The filter catalogue is unavailable.')
  }
}
