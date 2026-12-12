import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
}
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers })

interface StoredFile {
  bucket: string
  path: string
  size: string | null
  etag: string | null
}

function encode(bytes: Uint8Array) {
  let result = ''
  // Blocos múltiplos de três evitam padding no meio do arquivo.
  for (let offset = 0; offset < bytes.length; offset += 24576) {
    result += btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576)))
  }
  return result
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'POST') return respond({ error: 'Método inválido' }, 405)
  const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return respond({ error: 'Sessão necessária' }, 401)

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: { user }, error: authError } = await admin.auth.getUser(token)
    if (authError || !user) return respond({ error: 'Sessão inválida' }, 401)

    // O SQL valida o administrador usando apenas o ID autenticado.
    const { data, error } = await admin.rpc('admin_backup_snapshot', { requester: user.id })
    if (error) throw error
    if (data === null) return respond({ error: 'Acesso restrito a administradores' }, 403)
    const tables = data.tables as Record<string, unknown[]>
    const counts: Record<string, number> = {}
    if (Object.keys(tables).length !== 21 || !Array.isArray(data.files)) throw new Error('Snapshot incompleto')
    for (const [name, rows] of Object.entries(tables)) {
      if (!Array.isArray(rows)) throw new Error('Tabela incompleta')
      counts[name] = rows.length
    }

    const storage: Record<string, { path: string; type: string; base64: string }[]> =
      { avatars: [], methods: [], products: [], tutorials: [] }
    let bytes = 0
    for (const file of data.files as StoredFile[]) {
      const size = Number(file.size)
      if (file.size == null || !Number.isSafeInteger(size) || size < 0 || !Object.hasOwn(storage, file.bucket)) {
        throw new Error('Inventário inválido')
      }
      bytes += size
      if (bytes > 12 * 1024 * 1024) return respond({ error: 'Arquivos excedem 12 MiB. Use a exportação do Lovable e baixe o Storage.' }, 413)
      const { data: blob, error: downloadError } = await admin.storage.from(file.bucket).download(file.path)
      if (downloadError || !blob || blob.size !== size) throw new Error('Arquivo indisponível')
      storage[file.bucket].push({ path: file.path, type: blob.type, base64: encode(new Uint8Array(await blob.arrayBuffer())) })
    }

    return respond({
      version: 2, exported_at: data.exported_at, exported_by: user.email,
      tables, counts, storage, file_count: data.files.length,
      exclusions: ['auth', 'schema', 'secrets', 'push credentials and endpoints', 'anonymous suggestion authors', 'database exports'],
    })
  } catch {
    return respond({ error: 'Falha ao gerar o backup. Tente novamente.' }, 500)
  }
})
