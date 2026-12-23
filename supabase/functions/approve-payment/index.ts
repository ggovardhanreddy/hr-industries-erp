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

    const { payment_id, vote, comment } = await req.json();

    if (!payment_id || !vote || !['approved', 'rejected'].includes(vote)) {
      return new Response(JSON.stringify({ error: 'payment_id and vote (approved|rejected) required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get payment
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .select('*, approval_requests(*)')
      .eq('id', payment_id)
      .single();

    if (paymentError || !payment) {
      return new Response(JSON.stringify({ error: 'Payment not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (payment.status !== 'pending_approval') {
      return new Response(JSON.stringify({ error: `Payment is already ${payment.status}` }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get voter's partner record
    const { data: voter, error: voterError } = await supabase
      .from('partners')
      .select('id, name, role, permissions')
      .eq('user_id', user.id)
      .eq('company_id', payment.company_id)
      .eq('status', 'active')
      .single();

    if (voterError || !voter) {
      return new Response(JSON.stringify({ error: 'Not an active partner of this company' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const perms = voter.permissions as string[];
    if (voter.role !== 'owner' && !perms.includes('approve_payments')) {
      return new Response(JSON.stringify({ error: 'Permission denied: approve_payments required' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Rule: initiator cannot approve their own payment
    if (payment.initiated_by === user.id) {
      return new Response(JSON.stringify({ error: 'Initiator cannot approve their own payment' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get approval request
    const approvalRequest = payment.approval_requests?.[0];
    if (!approvalRequest) {
      return new Response(JSON.stringify({ error: 'No approval request found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check for duplicate vote
    const { data: existingVote } = await supabase
      .from('approval_votes')
      .select('id')
      .eq('approval_request_id', approvalRequest.id)
      .eq('partner_id', voter.id)
      .single();

    if (existingVote) {
      return new Response(JSON.stringify({ error: 'You have already voted on this approval' }), {
        status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Insert vote
    await supabase.from('approval_votes').insert({
      company_id: payment.company_id,
      approval_request_id: approvalRequest.id,
      partner_id: voter.id,
      vote,
      comment,
    });

    // Handle rejection
    if (vote === 'rejected') {
      await supabase.from('approval_requests')
        .update({ status: 'rejected' })
        .eq('id', approvalRequest.id);

      await supabase.from('payments')
        .update({ status: 'rejected' })
        .eq('id', payment_id);

      // Notify initiator
      const { data: initiatorPartner } = await supabase
        .from('partners')
        .select('id')
        .eq('user_id', payment.initiated_by)
        .single();

      if (initiatorPartner) {
        await supabase.from('notifications').insert({
          company_id: payment.company_id,
          partner_id: initiatorPartner.id,
          title: 'Payment Rejected',
          body: `${voter.name} rejected your payment of ₹${payment.amount.toLocaleString('en-IN')}. Reason: ${comment || 'No reason given'}`,
          type: 'payment_rejected',
          reference_type: 'payment',
          reference_id: payment_id,
        });
      }

      return new Response(JSON.stringify({ success: true, status: 'rejected' }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Count current approvals (after this vote)
    const { data: votes } = await supabase
      .from('approval_votes')
      .select('partner_id, vote')
      .eq('approval_request_id', approvalRequest.id)
      .eq('vote', 'approved');

    const approvalCount = (votes?.length ?? 0);
    const hasOwnerApproval = await checkOwnerApproval(supabase, payment.company_id, approvalRequest.id);
    const requiredMet = approvalCount >= approvalRequest.required_approvals && hasOwnerApproval;

    if (requiredMet) {
      // Mark as fully approved
      await supabase.from('approval_requests')
        .update({ status: 'fully_approved', current_approvals: approvalCount })
        .eq('id', approvalRequest.id);

      await supabase.from('payments')
        .update({ status: 'approved' })
        .eq('id', payment_id);

      // Notify all partners
      const { data: allPartners } = await supabase
        .from('partners')
        .select('id')
        .eq('company_id', payment.company_id)
        .eq('status', 'active');

      if (allPartners) {
        const notifs = allPartners.map((p: { id: string }) => ({
          company_id: payment.company_id,
          partner_id: p.id,
          title: 'Payment Approved',
          body: `Payment of ₹${payment.amount.toLocaleString('en-IN')} has been fully approved. ${payment.description || ''}`,
          type: 'payment_approved',
          reference_type: 'payment',
          reference_id: payment_id,
        }));
        await supabase.from('notifications').insert(notifs);
      }

      return new Response(JSON.stringify({ success: true, status: 'fully_approved' }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Partial approval – update count
    await supabase.from('approval_requests')
      .update({ current_approvals: approvalCount })
      .eq('id', approvalRequest.id);

    return new Response(JSON.stringify({
      success: true,
      status: 'pending',
      approvals_so_far: approvalCount,
      required: approvalRequest.required_approvals,
    }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('approve-payment error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function checkOwnerApproval(supabase: ReturnType<typeof createClient>, companyId: string, approvalRequestId: string): Promise<boolean> {
  const { data: ownerVote } = await supabase
    .from('approval_votes')
    .select('id')
    .eq('approval_request_id', approvalRequestId)
    .eq('vote', 'approved')
    .in('partner_id', (
      await supabase
        .from('partners')
        .select('id')
        .eq('company_id', companyId)
        .eq('role', 'owner')
        .then(r => r.data?.map((p: { id: string }) => p.id) ?? [])
    ));
  return (ownerVote?.length ?? 0) > 0;
}
