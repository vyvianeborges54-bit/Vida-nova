(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const config = window.VIDA_NOVA_CONFIG || {};
  const configured = config.SUPABASE_URL?.startsWith("https://") &&
    config.SUPABASE_ANON_KEY && !config.SUPABASE_ANON_KEY.includes("COLE_AQUI");
  let client = null, currentUser = null, records = [], channel = null;

  const authScreen = $("#auth-screen"), app = $("#app");
  const message = (text) => { $("#auth-message").textContent = text; };
  const toast = (text) => {
    const el = $("#toast"); el.textContent = text; el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2800);
  };
  const setSync = (text) => $("#sync-status").textContent = text;
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));

  if (configured && window.supabase) {
    client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  } else {
    message("O aplicativo está pronto para configuração. Adicione a URL e a chave pública do Supabase no arquivo config.js para ativar login e sincronização.");
    $("#login-btn").disabled = true;
    $("#signup-btn").disabled = true;
    $("#reset-btn").disabled = true;
  }

  $("#auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!client) return;
    const email = $("#email").value.trim(), password = $("#password").value;
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) message(error.message);
  });

  $("#signup-btn").addEventListener("click", async () => {
    if (!client) return;
    const email = $("#email").value.trim(), password = $("#password").value;
    if (!email || password.length < 8) return message("Informe um e-mail válido e uma senha com pelo menos 8 caracteres.");
    const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: location.href } });
    message(error ? error.message : "Conta criada! Confira seu e-mail para confirmar o cadastro, se a confirmação estiver habilitada.");
  });

  $("#reset-btn").addEventListener("click", async () => {
    if (!client) return;
    const email = $("#email").value.trim();
    if (!email) return message("Digite seu e-mail para receber o link de redefinição.");
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.href });
    message(error ? error.message : "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
  });

  async function showApp(user) {
    currentUser = user;
    authScreen.classList.add("hidden"); app.classList.remove("hidden");
    setSync("Conectando...");
    await loadRecords();
    subscribeRealtime();
  }
  async function signOut() {
    if (channel) await client.removeChannel(channel);
    await client.auth.signOut();
    currentUser = null; records = [];
    app.classList.add("hidden"); authScreen.classList.remove("hidden");
    setSync("Desconectado");
  }
  $("#logout-btn").addEventListener("click", signOut);

  async function loadRecords() {
    if (!client || !currentUser) return;
    setSync("Sincronizando...");
    const { data, error } = await client.from("records").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { setSync("Erro de sincronização"); toast("Não foi possível carregar os dados: " + error.message); return; }
    records = data || [];
    setSync("Sincronizado");
    render();
  }
  function subscribeRealtime() {
    if (!client || !currentUser) return;
    if (channel) client.removeChannel(channel);
    channel = client.channel("vida-nova-records")
      .on("postgres_changes", { event: "*", schema: "public", table: "records", filter: `user_id=eq.${currentUser.id}` }, () => loadRecords())
      .subscribe((status) => { if (status === "SUBSCRIBED") setSync("Sincronização ativa"); });
  }

  $$(".tab").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view)));
  $$("[data-go]").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.go)));
  function showView(name) {
    $$(".view").forEach(v => v.classList.add("hidden"));
    $("#view-" + name).classList.remove("hidden");
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
    if (name === "history") renderHistory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $$(".data-form").forEach(form => form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!client || !currentUser) return toast("Entre na sua conta primeiro.");
    const data = Object.fromEntries(new FormData(form).entries());
    Object.keys(data).forEach(k => { if (data[k] === "") delete data[k]; });
    const payload = { user_id: currentUser.id, kind: form.dataset.kind, data };
    const { error } = await client.from("records").insert(payload);
    if (error) return toast("Erro ao salvar: " + error.message);
    form.reset(); toast("Registro salvo e sincronizado!");
    await loadRecords(); showView("home");
  }));

  function labelFor(r) {
    const d = r.data || {};
    if (r.kind === "workout") return d.name || d.activity || "Treino";
    if (r.kind === "food") return d.meal || "Refeição";
    if (r.kind === "body") return "Medidas corporais";
    if (r.kind === "wellbeing") return "Bem-estar";
    return "Registro";
  }
  function detailsFor(r) {
    const d = r.data || {};
    if (r.kind === "workout") return [d.activity, d.duration ? `${d.duration} min` : "", d.notes].filter(Boolean).join(" · ");
    if (r.kind === "food") return [d.items, d.calories ? `${d.calories} kcal estimadas` : ""].filter(Boolean).join(" · ");
    if (r.kind === "body") return Object.entries(d).filter(([k,v]) => k !== "notes" && v).map(([k,v]) => `${k}: ${v}`).join(" · ") + (d.notes ? ` · ${d.notes}` : "");
    return Object.entries(d).map(([k,v]) => `${k}: ${v}`).join(" · ");
  }
  function renderList(items, target) {
    const el = $(target);
    if (!items.length) { el.innerHTML = '<p class="muted">Nenhum registro ainda. Comece adicionando suas atividades.</p>'; return; }
    el.innerHTML = items.map(r => `<article class="record"><div class="record-top"><strong>${escapeHtml(labelFor(r))}</strong><small>${new Date(r.created_at).toLocaleString("pt-BR")}</small></div><p>${escapeHtml(detailsFor(r))}</p></article>`).join("");
  }
  function renderHistory() { renderList(records, "#history-list"); }
  function render() {
    $("#total-records").textContent = records.length;
    $("#total-workouts").textContent = records.filter(r => r.kind === "workout").length;
    const lastBody = records.find(r => r.kind === "body" && r.data?.weight);
    $("#latest-weight").textContent = lastBody ? `${lastBody.data.weight} kg` : "—";
    renderList(records.slice(0, 5), "#recent-list");
    renderHistory();
  }

  $("#export-btn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = "vida-nova-backup.json"; a.click(); URL.revokeObjectURL(url);
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
  }

  if (client) {
    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) showApp(data.session.user);
    });
    client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) showApp(session.user);
      else if (currentUser) { currentUser = null; records = []; app.classList.add("hidden"); authScreen.classList.remove("hidden"); }
    });
  }
})();