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

    const { quizId } = (await req.json()) as { quizId: string }
    const adminClient = createClient(supabaseUrl, serviceKey)

    const { data: quiz, error: quizErr } = await adminClient
      .from('quizzes')
      .select('*')
      .eq('id', quizId)
      .single()

    if (quizErr || !quiz) {
      return new Response(JSON.stringify({ error: 'Kuis tidak ditemukan' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const now = new Date()
    if (now < new Date(quiz.open_at) || now > new Date(quiz.close_at)) {
      return new Response(JSON.stringify({ error: 'Kuis sedang tidak dibuka' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Cek apakah ada attempt aktif yang belum disubmit
    const { data: existingAttempts } = await adminClient
      .from('quiz_attempts')
      .select('*')
      .eq('quiz_id', quizId)
      .eq('student_id', user.id)
      .order('started_at', { ascending: false })

    const active = (existingAttempts || []).find((a) => !a.submitted_at)
    let attempt = active

    if (!attempt) {
      if ((existingAttempts?.length || 0) >= quiz.max_attempts) {
        return new Response(
          JSON.stringify({ error: 'Batas percobaan kuis sudah habis' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const rawDeadline = new Date(now.getTime() + quiz.duration_min * 60 * 1000)
      const closeAt = new Date(quiz.close_at)
      const deadline = rawDeadline < closeAt ? rawDeadline : closeAt

      const { data: created, error: createErr } = await adminClient
        .from('quiz_attempts')
        .insert({
          quiz_id: quizId,
          student_id: user.id,
          started_at: now.toISOString(),
          deadline_at: deadline.toISOString(),
        })
        .select()
        .single()

      if (createErr || !created) {
        throw createErr || new Error('Gagal memulai percobaan kuis')
      }
      attempt = created
    }

    // Ambil soal TANPA question_keys
    const { data: questions, error: qErr } = await adminClient
      .from('questions')
      .select('id, quiz_id, tipe, teks, opsi, poin, urutan')
      .eq('quiz_id', quizId)
      .order('urutan')

    if (qErr) throw qErr

    const { data: savedAnswers } = await adminClient
      .from('quiz_answers')
      .select('question_id, jawaban')
      .eq('attempt_id', attempt.id)

    return new Response(
      JSON.stringify({
        attempt,
        questions: questions || [],
        savedAnswers: savedAnswers || [],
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
