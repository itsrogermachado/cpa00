import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface CreateOperatorRequest {
  email: string;
  password: string;
  fullName: string;
  nickname?: string;
  username?: string;
  whatsapp?: string;
}

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("create-team-operator: request received");
    // Get the authorization header to identify the manager
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Extract JWT from Bearer token
    const jwt = authHeader.slice("Bearer ".length).trim();
    const invalidToken = !jwt || jwt === "undefined" || jwt === "null";
    console.log("create-team-operator: auth header inspected", {
      hasAuthHeader: Boolean(authHeader),
      tokenLength: jwt?.length || 0,
      invalidToken,
    });

    if (invalidToken) {
      return new Response(
        JSON.stringify({ error: "Usuário não autenticado" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Backend clients
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify JWT via getUser (works across all supabase-js versions)
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: userData, error: userError } = await authClient.auth.getUser();
    const managerId = userData?.user?.id;

    if (userError || !managerId) {
      console.error("create-team-operator: auth failed", userError);
      return new Response(
        JSON.stringify({ error: "Usuário não autenticado" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Admin client for privileged operations (create user, bypass RLS)
    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Quem já é operador de algum time não pode montar um time próprio.
    // Sem isso, um operador criaria "sub-operadores" que nem conseguiria ver na tela.
    const { data: callerMembership } = await adminClient
      .from("team_members")
      .select("id")
      .eq("operator_id", managerId)
      .maybeSingle();

    if (callerMembership) {
      return new Response(
        JSON.stringify({ error: "Operadores não podem criar outros operadores" }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Parse request body
    const { email, password, fullName, nickname, username, whatsapp }: CreateOperatorRequest = await req.json();

    console.log("create-team-operator: payload validated", {
      managerId,
      email: (email || "").toLowerCase().trim(),
      hasNickname: Boolean(nickname && nickname.trim()),
      hasUsername: Boolean(username && username.trim()),
      hasWhatsapp: Boolean(whatsapp && whatsapp.trim()),
    });

    // Validate inputs
    if (!email || !password || !fullName) {
      return new Response(
        JSON.stringify({ error: "Email, senha e nome são obrigatórios" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (password.length < 6) {
      return new Response(
        JSON.stringify({ error: "A senha deve ter pelo menos 6 caracteres" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Reuse adminClient for database operations

    // Check if email is already in use
    const { data: existingProfile } = await adminClient
      .from("profiles")
      .select("id")
      .eq("email", email.toLowerCase().trim())
      .maybeSingle();

    if (existingProfile) {
      return new Response(
        JSON.stringify({ error: "Este email já está cadastrado no sistema" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create the new user account
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email: email.toLowerCase().trim(),
      password,
      email_confirm: true, // Auto-confirm email since manager is creating
      user_metadata: {
        full_name: fullName.trim(),
      },
    });

    if (createError || !newUser.user) {
      console.error("Error creating user:", createError);
      return new Response(
        JSON.stringify({ error: createError?.message || "Erro ao criar usuário" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Update profile with username and whatsapp if provided
    if (username?.trim() || whatsapp?.trim()) {
      await adminClient
        .from("profiles")
        .update({
          username: username?.trim() || null,
          whatsapp: whatsapp?.trim() || null,
        })
        .eq("id", newUser.user.id);
    }

    // Add team member relationship (team_name is now managed in the teams table)
    const { error: teamError } = await adminClient
      .from("team_members")
      .insert({
        manager_id: managerId,
        operator_id: newUser.user.id,
        nickname: nickname?.trim() || null,
      });

    if (teamError) {
      console.error("Error creating team member:", teamError);
      // Try to clean up the created user
      await adminClient.auth.admin.deleteUser(newUser.user.id);
      return new Response(
        JSON.stringify({ error: "Erro ao adicionar operador ao time" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Garante que o gestor tenha a linha do time (com o nome "Meu Time" se for o primeiro operador).
    // Antes isso era feito pelo navegador para qualquer pessoa que abrisse a aba, e enchia a tabela de lixo.
    await adminClient
      .from("teams")
      .upsert({ manager_id: managerId, name: "Meu Time" }, { onConflict: "manager_id", ignoreDuplicates: true });

    return new Response(
      JSON.stringify({
        success: true,
        operator: {
          id: newUser.user.id,
          email: newUser.user.email,
          fullName: fullName.trim(),
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    console.error("Error in create-team-operator:", error);
    return new Response(
      JSON.stringify({ error: (error as Error)?.message || "Erro interno do servidor" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
