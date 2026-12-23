import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { company_id, name, email, role, capital_share, permissions } = await req.json();

    if (!company_id || !name || !email) {
      return new Response(JSON.stringify({ error: 'company_id, name, email are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Only owner can invite partners
    const { data: inviter } = await supabase
      .from('partners')
      .select('id, role')
      .eq('user_id', user.id)
      .eq('company_id', company_id)
      .eq('status', 'active')
      .single();

    if (!inviter || inviter.role !== 'owner') {
      return new Response(JSON.stringify({ error: 'Only the owner can invite partners' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if partner already exists
    const { data: existingPartner } = await supabase
      .from('partners')
      .select('id, status')
      .eq('company_id', company_id)
      .eq('email', email)
      .single();

    if (existingPartner && existingPartner.status !== 'invited') {
      return new Response(JSON.stringify({ error: 'A partner with this email already exists' }), {
        status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create partner record (pre-create before auth invite)
    const { data: partner, error: partnerError } = existingPartner
      ? { data: existingPartner, error: null }
      : await supabase.from('partners').insert({
          company_id,
          name,
          email,
          role: role || 'partner',
          capital_share: capital_share || 0,
          permissions: permissions || ['view_financials', 'enter_expenses', 'upload_bills'],
          status: 'invited',
          invited_at: new Date().toISOString(),
        }).select().single();

    if (partnerError) throw partnerError;

    // Send auth invite via Supabase Auth
    const { error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${Deno.env.get('SITE_URL')}/auth/accept-invite`,
      data: {
        company_id,
        partner_id: partner.id,
        name,
      },
    });

    if (inviteError) {
      return new Response(JSON.stringify({ error: inviteError.message }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      data: partner,
      message: `Invitation sent to ${email}`,
    }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('invite-partner error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
