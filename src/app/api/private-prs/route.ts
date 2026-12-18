import { createSupabaseRouteHandlerClient, createSupabaseServiceClient, getVerifiedSession } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

// GET — the signed-in user's own private PRs. RLS limits the rows to their own.
export async function GET(request: NextRequest) {
  try {
    const supabase = createSupabaseRouteHandlerClient(request)
    const { data: { session }, error: sessionError } = await getVerifiedSession(supabase)

    if (sessionError || !session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
    }

    const { data: meta } = await supabase
      .from('sync_metadata')
      .select('private_sync_enabled')
      .eq('user_id', session.user.id)
      .maybeSingle<{ private_sync_enabled: boolean }>()

    const enabled = meta?.private_sync_enabled ?? false

    if (!enabled) {
      return NextResponse.json({ enabled, prs: [] }, { headers: NO_STORE })
    }

    const { data: prs, error } = await supabase
      .from('private_pull_requests')
      .select('id, repo_full_name, pr_number, title, body_summary, pr_url, merged_at, additions, deletions, commits_count, owner_avatar_url')
      .eq('user_id', session.user.id)
      .order('merged_at', { ascending: false })
      .limit(1000)

    if (error) {
      return NextResponse.json({ error: 'Database error', message: error.message }, { status: 500, headers: NO_STORE })
    }

    return NextResponse.json({ enabled, prs: prs ?? [] }, { headers: NO_STORE })
  } catch (error) {
    console.error('Error in GET /api/private-prs:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}

// DELETE — turn private sync off and erase the stored private PRs.
// The GitHub token itself can only be revoked by the user on github.com.
export async function DELETE(request: NextRequest) {
  try {
    const supabase = createSupabaseRouteHandlerClient(request)
    const { data: { session }, error: sessionError } = await getVerifiedSession(supabase)

    if (sessionError || !session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
    }

    const serviceClient = createSupabaseServiceClient()

    const { error: flagError } = await serviceClient
      .from('sync_metadata')
      .update({ private_sync_enabled: false } as never)
      .eq('user_id', session.user.id)

    if (flagError) {
      return NextResponse.json({ error: 'Database error', message: flagError.message }, { status: 500, headers: NO_STORE })
    }

    const { error: deleteError } = await serviceClient
      .from('private_pull_requests')
      .delete()
      .eq('user_id', session.user.id)

    if (deleteError) {
      return NextResponse.json({ error: 'Database error', message: deleteError.message }, { status: 500, headers: NO_STORE })
    }

    return NextResponse.json({ success: true }, { headers: NO_STORE })
  } catch (error) {
    console.error('Error in DELETE /api/private-prs:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}
