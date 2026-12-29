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


  // Planejador de treinos: fichas privadas salvas na tabela existente.
  const exerciseRows = $("#exercise-rows");
  $("#add-exercise")?.addEventListener("click", () => {
    const row=document.createElement("div"); row.className="exercise-row";
    row.innerHTML='<div><label>Exercício</label><input name="exercise" required placeholder="Nome do exercício"></div><div><label>Séries</label><input name="sets" type="number" min="1" value="3" required></div><div><label>Repetições</label><input name="reps" required placeholder="Ex.: 8–10"></div><div><label>Carga (kg)</label><input name="load" type="number" min="0" step="0.5" placeholder="Opcional"></div><button type="button" class="remove-exercise" aria-label="Remover exercício">×</button>';
    exerciseRows.append(row);
  });
  exerciseRows?.addEventListener("click",e=>{if(e.target.closest(".remove-exercise")&&exerciseRows.querySelectorAll(".exercise-row").length>1)e.target.closest(".exercise-row").remove();});
  $("#plan-form")?.addEventListener("submit",async e=>{
    e.preventDefault(); if(!client||!currentUser)return toast("Entre na sua conta primeiro.");
    const fd=new FormData(e.currentTarget), names=fd.getAll("exercise"), sets=fd.getAll("sets"), reps=fd.getAll("reps"), loads=fd.getAll("load");
    const exercises=names.map((name,i)=>({name:String(name).trim(),sets:Number(sets[i]),reps:String(reps[i]).trim(),load:loads[i]?Number(loads[i]):null}));
    if(!exercises.length||exercises.some(x=>!x.name||!x.reps||!x.sets))return toast("Complete os exercícios da ficha.");
    const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"plan",data:{name:String(fd.get("planName")).trim(),focus:fd.get("focus"),exercises}});
    if(error)return toast("Não foi possível salvar: "+error.message);
    e.currentTarget.reset();exerciseRows.innerHTML="";$("#add-exercise").click();toast("Ficha salva!");await loadRecords();
  });
  function renderPlans(){
    const target=$("#saved-plans-list");if(!target)return;
    const plans=records.filter(r=>r.kind==="plan");
    if(!plans.length){target.innerHTML='<p class="muted">Você ainda não salvou nenhuma ficha.</p>';return;}
    target.innerHTML=plans.map(p=>'<article class="record"><div class="record-top"><strong>'+escapeHtml(p.data?.name||"Ficha de treino")+'</strong><small>'+new Date(p.created_at).toLocaleDateString("pt-BR")+'</small></div><p>'+escapeHtml(p.data?.focus||"")+'</p><ul class="exercise-summary">'+(p.data?.exercises||[]).map(x=>'<li>'+escapeHtml(x.name)+' — '+escapeHtml(x.sets)+' × '+escapeHtml(x.reps)+(x.load?' · '+escapeHtml(x.load)+' kg':'')+'</li>').join("")+'</ul></article>').join("");
  }
  let restInterval=null,restRemaining=90;const restDisplay=$("#rest-display");
  function paintTimer(){if(restDisplay)restDisplay.textContent=String(Math.floor(restRemaining/60)).padStart(2,"0")+":"+String(restRemaining%60).padStart(2,"0");}
  $("#timer-start")?.addEventListener("click",()=>{if(restInterval)return;if(restRemaining<=0)restRemaining=90;restInterval=setInterval(()=>{restRemaining--;paintTimer();if(restRemaining<=0){clearInterval(restInterval);restInterval=null;toast("Descanso concluído!");}},1000);});
  $("#timer-reset")?.addEventListener("click",()=>{if(restInterval)clearInterval(restInterval);restInterval=null;restRemaining=90;paintTimer();});
  const renderBase=render;render=function(){renderBase();renderPlans();};renderPlans();paintTimer();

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