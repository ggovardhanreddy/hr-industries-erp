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

    // Get the requesting user
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const {
      company_id, amount, payment_method, bank_account_id,
      payee_type, payee_id, bill_ids, description, idempotency_key, industry,
    } = body;

    // Validate required fields
    if (!company_id || !amount || !bank_account_id) {
      return new Response(JSON.stringify({ error: 'Missing required fields: company_id, amount, bank_account_id' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check idempotency key
    if (idempotency_key) {
      const { data: existing } = await supabase
        .from('payments')
        .select('id')
        .eq('idempotency_key', idempotency_key)
        .single();
      if (existing) {
        return new Response(JSON.stringify({ data: existing, duplicate: true }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Verify initiator is an active partner of this company
    const { data: partner, error: partnerError } = await supabase
      .from('partners')
      .select('id, name, role, permissions')
      .eq('user_id', user.id)
      .eq('company_id', company_id)
      .eq('status', 'active')
      .single();

    if (partnerError || !partner) {
      return new Response(JSON.stringify({ error: 'Not an active partner of this company' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check permission
    const perms = partner.permissions as string[];
    if (partner.role !== 'owner' && !perms.includes('initiate_payments')) {
      return new Response(JSON.stringify({ error: 'Permission denied: initiate_payments required' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate payment number
    const { data: paymentNumberData } = await supabase.rpc('generate_payment_number');
    const paymentNumber = paymentNumberData || `PAY-${Date.now()}`;

    // Create payment record
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        company_id,
        payment_number: paymentNumber,
        payment_type: 'outgoing',
        industry: industry || 'shared',
        payee_type,
        payee_id,
        bank_account_id,
        payment_method,
        amount,
        description,
        status: 'pending_approval',
        idempotency_key,
        initiated_by: user.id,
      })
      .select()
      .single();

    if (paymentError) throw paymentError;

    // Create approval request
    const { data: approvalRequest, error: approvalError } = await supabase
      .from('approval_requests')
      .insert({
        company_id,
        payment_id: payment.id,
        status: 'pending',
        required_approvals: 2,
        current_approvals: 0,
      })
      .select()
      .single();

    if (approvalError) throw approvalError;

    // Create bill allocations if provided
    if (bill_ids && bill_ids.length > 0) {
      const allocations = bill_ids.map((bid: string) => ({
        company_id,
        payment_id: payment.id,
        bill_id: bid,
        amount: amount / bill_ids.length, // Simple equal split; can be adjusted
      }));
      await supabase.from('payment_allocations').insert(allocations);
    }

    // Send notifications to all partners (except initiator)
    const { data: allPartners } = await supabase
      .from('partners')
      .select('id')
      .eq('company_id', company_id)
      .eq('status', 'active')
      .neq('id', partner.id);

    if (allPartners && allPartners.length > 0) {
      const notifications = allPartners.map((p: { id: string }) => ({
        company_id,
        partner_id: p.id,
        title: 'Payment Approval Required',
        body: `${partner.name} initiated a payment of ₹${amount.toLocaleString('en-IN')}. ${description || ''}`,
        type: 'payment_approval_requested',
        reference_type: 'payment',
        reference_id: payment.id,
      }));
      await supabase.from('notifications').insert(notifications);
    }

    return new Response(JSON.stringify({
      success: true,
      data: { payment, approval_request: approvalRequest },
    }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('initiate-payment error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
