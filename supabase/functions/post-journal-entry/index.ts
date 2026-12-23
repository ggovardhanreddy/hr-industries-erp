import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface JournalLine {
  account_id: string;
  description?: string;
  debit: number;
  credit: number;
  entity_type?: string;
  entity_id?: string;
}

interface JournalEntryInput {
  company_id: string;
  entry_date: string;
  description: string;
  industry?: string;
  reference_type?: string;
  reference_id?: string;
  lines: JournalLine[];
}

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

    const body: JournalEntryInput = await req.json();
    const { company_id, entry_date, description, industry, reference_type, reference_id, lines } = body;

    // Validate required fields
    if (!company_id || !entry_date || !description || !lines || lines.length === 0) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify partner belongs to company
    const { data: partner } = await supabase
      .from('partners')
      .select('id, role, permissions')
      .eq('user_id', user.id)
      .eq('company_id', company_id)
      .eq('status', 'active')
      .single();

    if (!partner) {
      return new Response(JSON.stringify({ error: 'Not an active partner of this company' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate double-entry: total debit MUST equal total credit
    const totalDebit = lines.reduce((sum, l) => sum + (l.debit || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + (l.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      return new Response(JSON.stringify({
        error: `Journal entry does not balance. Debit: ${totalDebit}, Credit: ${totalCredit}, Difference: ${Math.abs(totalDebit - totalCredit).toFixed(2)}`,
      }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (totalDebit <= 0) {
      return new Response(JSON.stringify({ error: 'Journal entry total must be greater than zero' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate each line: cannot have both debit and credit
    for (const line of lines) {
      if (line.debit > 0 && line.credit > 0) {
        return new Response(JSON.stringify({ error: 'Each journal line can only have debit OR credit, not both' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (line.debit < 0 || line.credit < 0) {
        return new Response(JSON.stringify({ error: 'Debit and credit amounts cannot be negative' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Verify all accounts belong to this company
    const accountIds = lines.map(l => l.account_id);
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id')
      .eq('company_id', company_id)
      .in('id', accountIds);

    if (accountsError || !accounts || accounts.length !== accountIds.length) {
      return new Response(JSON.stringify({ error: 'One or more accounts are invalid or do not belong to this company' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate entry number
    const { data: entryNumberData } = await supabase.rpc('generate_entry_number', { prefix: 'JE' });
    const entryNumber = entryNumberData || `JE-${Date.now()}`;

    // Create journal entry as POSTED directly (service role bypass for posting)
    const { data: journalEntry, error: jeError } = await supabase
      .from('journal_entries')
      .insert({
        company_id,
        entry_number: entryNumber,
        entry_date,
        description,
        industry: industry || 'shared',
        reference_type,
        reference_id,
        status: 'posted',
        total_debit: totalDebit,
        total_credit: totalCredit,
        posted_at: new Date().toISOString(),
        posted_by: user.id,
        created_by: user.id,
      })
      .select()
      .single();

    if (jeError) throw jeError;

    // Insert journal lines
    const journalLines = lines.map(line => ({
      company_id,
      journal_entry_id: journalEntry.id,
      account_id: line.account_id,
      description: line.description,
      debit: line.debit || 0,
      credit: line.credit || 0,
      entity_type: line.entity_type,
      entity_id: line.entity_id,
    }));

    const { error: linesError } = await supabase
      .from('journal_lines')
      .insert(journalLines);

    if (linesError) {
      // Rollback journal entry
      await supabase.from('journal_entries').delete().eq('id', journalEntry.id);
      throw linesError;
    }

    return new Response(JSON.stringify({
      success: true,
      data: journalEntry,
    }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('post-journal-entry error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
