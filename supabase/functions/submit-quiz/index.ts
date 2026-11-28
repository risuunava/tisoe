// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { attemptId, answers, violationCount } = (await req.json()) as {
      attemptId: string
      answers: Record<string, string>
      violationCount?: number
    }

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: attempt, error: attErr } = await adminClient
      .from('quiz_attempts')
      .select('*')
      .eq('id', attemptId)
      .single()

    if (attErr || !attempt || attempt.student_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Attempt tidak valid' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (attempt.submitted_at) {
      return new Response(JSON.stringify({ error: 'Kuis sudah dikumpulkan sebelumnya' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Grace period 30 detik untuk jitter & jaringan lambat
    const now = new Date()
    const deadlineWithGrace = new Date(new Date(attempt.deadline_at).getTime() + 30_000)
    const isPastGrace = now > deadlineWithGrace

    const { data: questions } = await adminClient
      .from('questions')
      .select('id, tipe, poin')
      .eq('quiz_id', attempt.quiz_id)

    const { data: keys } = await adminClient
      .from('question_keys')
      .select('question_id, kunci')
      .in(
        'question_id',
        (questions || []).map((q) => q.id)
      )

    const keyMap = new Map((keys || []).map((k) => [k.question_id, k.kunci]))

    let totalScore = 0
    const answerRows = (questions || []).map((q) => {
      const ans = (answers?.[q.id] ?? '').trim()
      let skor: number | null = null
      if (q.tipe === 'pg') {
        const correct = keyMap.get(q.id)
        skor = correct && ans === correct ? Number(q.poin) : 0
        totalScore += skor
      }
      return {
        attempt_id: attemptId,
        question_id: q.id,
        jawaban: ans || null,
        skor,
      }
    })

    if (answerRows.length > 0) {
      const { error: ansErr } = await adminClient
        .from('quiz_answers')
        .upsert(answerRows, { onConflict: 'attempt_id,question_id' })
      if (ansErr) throw ansErr
    }

    const { data: updated, error: updErr } = await adminClient
      .from('quiz_attempts')
      .update({
        submitted_at: now.toISOString(),
        score: totalScore,
        violation_count: violationCount ?? attempt.violation_count ?? 0,
      })
      .eq('id', attemptId)
      .select()
      .single()

    if (updErr) throw updErr

    return new Response(
      JSON.stringify({
        attempt: updated,
        score: totalScore,
        lateWarning: isPastGrace,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
