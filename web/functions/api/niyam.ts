// Only published assignments can be requested. Return text, never third-party markup.
export async function onRequestGet({ request }: { request: Request }) {
  const id = new URL(request.url).searchParams.get("id")
  if (!id || !["75", "77", "78", "79"].includes(id)) return new Response(null, { status: 404 })
  try {
    const response = await fetch("https://www.anirdesh.com/vachanamrut/index.php?format=gu&vachno=" + id, {
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) throw Error()
    const html = await response.text()
    const rows = [...html.matchAll(new RegExp('<p id="vach-' + id + '-para-([0-9]+)"[^>]*>([\\s\\S]*?)</p>', "g"))]
    if (!rows.length || !html.includes('class="iti"')) throw Error()
    const paragraphs = rows.map(([, number, body], index) => {
      if (+number !== index + 1) throw Error()
      return body
        .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replaceAll("&nbsp;", " ")
        .replaceAll("&amp;", "&")
        .trim()
    })
    return Response.json(paragraphs, { headers: { "Cache-Control": "public, max-age=86400" } })
  } catch {
    return new Response(null, { status: 502 })
  }
}
