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
    if (!client) {
      message("A conexão de login não foi carregada. Atualize a página e tente novamente.");
      return;
    }
    const email = $("#email").value.trim(), password = $("#password").value;
    const button = $("#login-btn");
    button.disabled = true;
    button.textContent = "Entrando...";
    message("Conectando à sua conta...");
    try {
      let timeoutId;
      const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("O servidor de autenticação não respondeu em 20 segundos.")), 20000);
      });
      let result;
      try {
        result = await Promise.race([
          client.auth.signInWithPassword({ email, password }),
          timeout
        ]);
      } finally {
        clearTimeout(timeoutId);
      }
      if (result.error) {
        message("Não foi possível entrar: " + result.error.message);
      } else if (result.data?.user && result.data?.session) {
        await showApp(result.data.user);
      } else {
        message("O login foi processado, mas não recebemos uma sessão. Tente novamente.");
      }
    } catch (error) {
      message("Falha na conexão. Verifique sua internet e tente novamente. " + (error?.message || ""));
    } finally {
      button.disabled = false;
      button.textContent = "Entrar";
    }
  });

  $("#signup-btn").addEventListener("click", async () => {
    if (!client) return message("A conexão de login não foi carregada. Atualize a página e tente novamente.");
    const email = $("#email").value.trim(), password = $("#password").value;
    if (!email || password.length < 8) return message("Informe um e-mail válido e uma senha com pelo menos 8 caracteres.");
    const button = $("#signup-btn");
    button.disabled = true;
    message("Criando sua conta...");
    try {
      const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: location.href } });
      message(error ? error.message : "Conta criada! Confira seu e-mail para confirmar o cadastro, se a confirmação estiver habilitada.");
    } catch (error) {
      message("Não foi possível criar a conta. Verifique sua internet e tente novamente. " + (error?.message || ""));
    } finally {
      button.disabled = false;
    }
  });

  $("#reset-btn").addEventListener("click", async () => {
    if (!client) return message("A conexão de login não foi carregada. Atualize a página e tente novamente.");
    const email = $("#email").value.trim();
    if (!email) return message("Digite seu e-mail para receber o link de redefinição.");
    const button = $("#reset-btn");
    button.disabled = true;
    message("Enviando solicitação...");
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.href });
      message(error ? error.message : "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
    } catch (error) {
      message("Não foi possível conectar. Verifique sua internet e tente novamente. " + (error?.message || ""));
    } finally {
      button.disabled = false;
    }
  });

  const avatarLooks = {
    girl1:{skin:"#d99b73",hair:"#493027",shirt:"#e98bb0",style:"long"},
    girl2:{skin:"#9b6044",hair:"#211b1a",shirt:"#a98bd4",style:"curly"},
    girl3:{skin:"#75452f",hair:"#211716",shirt:"#e6a4b8",style:"coily"},
    girl4:{skin:"#f0c29b",hair:"#b65c38",shirt:"#e8a0a8",style:"long"},
    girl5:{skin:"#e2ad87",hair:"#30202c",shirt:"#9bc7bd",style:"bob"},
    boy1:{skin:"#e2b28d",hair:"#493027",shirt:"#88a9d8",style:"short"},
    boy2:{skin:"#a86e4e",hair:"#211b1a",shirt:"#a98bd4",style:"curly"},
    boy3:{skin:"#70442f",hair:"#211716",shirt:"#e6a4b8",style:"coily"}
  };
  function avatarSvg(id){
    const a=avatarLooks[id]||avatarLooks.girl1;
    const hair=a.style==="long"||a.style==="curly"||a.style==="coily"
      ? '<path d="M17 39 Q9 8 32 7 Q57 5 49 42 L47 62 Q41 55 39 39 L23 42 Q22 54 16 61Z" fill="'+a.hair+'"/>'
      : a.style==="bob" ? '<path d="M14 38 Q9 8 32 8 Q55 8 50 40 L47 56 L17 56Z" fill="'+a.hair+'"/>'
      : '<path d="M15 35 Q13 8 32 8 Q51 8 49 35 L44 25 Q31 17 20 28Z" fill="'+a.hair+'"/>';
    return '<svg viewBox="0 0 64 72" role="img" aria-label="Personagem 2D"><ellipse cx="32" cy="68" rx="19" ry="3" fill="#6d5140" opacity=".12"/><path d="M12 68 Q13 48 32 48 Q51 48 52 68Z" fill="'+a.shirt+'"/>'+hair+'<ellipse cx="32" cy="34" rx="15" ry="19" fill="'+a.skin+'"/><path d="M18 30 Q18 13 32 13 Q47 13 47 29 Q39 21 31 22 Q24 22 18 30Z" fill="'+a.hair+'"/><circle class="avatar-eye" cx="26" cy="35" r="1.7" fill="#38251f"/><circle class="avatar-eye" cx="38" cy="35" r="1.7" fill="#38251f"/><path d="M28 42 Q32 46 36 42" fill="none" stroke="#9d4f55" stroke-width="1.8" stroke-linecap="round"/><circle cx="22" cy="40" r="2.3" fill="#e98b91" opacity=".55"/><circle cx="42" cy="40" r="2.3" fill="#e98b91" opacity=".55"/><path d="M25 51 L32 57 L39 51" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/></svg>';
  }
  function paintAvatar(value) {
    const chosen=value||"girl1", face=$("#avatar-face");
    if(face) face.innerHTML=avatarSvg(chosen);
    $("#avatar-picker")?.querySelectorAll("[data-avatar]").forEach(btn=>btn.classList.toggle("selected",btn.dataset.avatar===chosen));
  }
  function celebrateAvatar(){
    const wrap=$(".profile-avatar-wrap"); if(!wrap)return;
    const burst=document.createElement("span"); burst.className="avatar-celebration"; burst.setAttribute("aria-hidden","true");
    burst.textContent="✨ 💗 ✨"; wrap.appendChild(burst); setTimeout(()=>burst.remove(),1500);
  }
  function setupAvatarPicker(){
    $("#avatar-picker")?.querySelectorAll("[data-character]").forEach(node=>{node.innerHTML=avatarSvg(node.dataset.character);});
    $("#avatar-picker")?.addEventListener("click",async event=>{
      const btn=event.target.closest("[data-avatar]"); if(!btn)return;
      if(!currentUser){toast("Entre na sua conta para salvar seu personagem.");return;}
      const avatar=btn.dataset.avatar;
      paintAvatar(avatar);
      try{localStorage.setItem("vida-nova-avatar-"+currentUser.id,avatar);}catch(_){}
      $("#avatar-picker").classList.add("hidden"); celebrateAvatar();
      if(client){
        const {data,error}=await client.auth.updateUser({data:{avatar}});
        if(!error){currentUser=data.user||currentUser;toast("Personagem atualizado!");return;}
        toast("Personagem escolhido neste aparelho. A sincronização da conta falhou; tente novamente mais tarde.");
      }else toast("Personagem atualizado neste aparelho!");
    });
  }
  async function showApp(user) {
    currentUser = user;
    let savedAvatar=user.user_metadata?.avatar; try{savedAvatar=savedAvatar||localStorage.getItem("vida-nova-avatar-"+user.id);}catch(_){} paintAvatar(savedAvatar||"girl1");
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
  $("#avatar-button")?.addEventListener("click",()=>$("#avatar-picker").classList.toggle("hidden"));
  $("#avatar-picker")?.querySelectorAll("[data-avatar]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!client||!currentUser)return;
    const avatar=btn.dataset.avatar;
    const {data,error}=await client.auth.updateUser({data:{avatar}});
    if(error)return toast("Não foi possível atualizar o avatar: "+error.message);
    currentUser=data.user||currentUser;paintAvatar(avatar);$("#avatar-picker").classList.add("hidden");toast("Avatar atualizado!");
  }));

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


  function showView(name) {
    const target = $("#view-" + name);
    if (!target) { toast("Esta seção ainda não está disponível. Atualize a página e tente novamente."); return; }
    $$(".view").forEach(v => v.classList.add("hidden"));
    target.classList.remove("hidden");
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
    if (name === "history") renderHistory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  // Navegação delegada: funciona também em botões criados dinamicamente.
  document.addEventListener("click", event => {
    const control = event.target.closest(".tab[data-view], [data-go]");
    if (!control) return;
    const name = control.dataset.view || control.dataset.go;
    if (!name) return;
    event.preventDefault();
    showView(name);
  }, true);

  $$(".data-form").forEach(form => form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!client || !currentUser) return toast("Entre na sua conta primeiro.");
    const data = Object.fromEntries(new FormData(form).entries());
    Object.keys(data).forEach(k => { if (data[k] === "") delete data[k]; });
    if(form.dataset.kind==="workout"){data.completed=true;data.completed_at=new Date().toISOString();}
    const payload = { user_id: currentUser.id, kind: form.dataset.kind, data };
    const { error } = await client.from("records").insert(payload);
    if (error) return toast("Erro ao salvar: " + error.message);
    form.reset(); toast("Registro salvo e sincronizado!");
    await loadRecords(); showView("home");
  }));

  function labelFor(r) {
    const d=r.data||{};
    if(r.kind==="workout")return d.name||d.activity||"Treino registrado";
    if(r.kind==="food")return d.meal||"Refeição";
    if(r.kind==="body")return "Medidas corporais";
    if(r.kind==="wellbeing")return "Bem-estar";
    if(r.kind==="plan")return d.name||"Ficha de treino";
    if(r.kind==="training_week")return "Planejamento semanal";
    if(r.kind==="workout_session")return d.planName||d.name||"Treino realizado";
    return "Registro";
  }
  function readableValue(v){
    if(v===null||v===undefined||v==="")return "";
    if(Array.isArray(v))return v.map(readableValue).filter(Boolean).join(", ");
    if(typeof v==="object")return Object.entries(v).map(([k,val])=>k+": "+readableValue(val)).filter(Boolean).join(" · ");
    return String(v);
  }
  function detailsFor(r){
    const d=r.data||{};
    if(r.kind==="plan"||r.kind==="workout_session"){
      const exercises=Array.isArray(d.exercises)?d.exercises.map(x=>[x.name,x.sets?x.sets+" séries":"",x.reps?x.reps+" rep.":"",x.load?x.load+" kg":""].filter(Boolean).join(" — ")).join("; "):"";
      return [d.focus,exercises,d.notes].filter(Boolean).join(" · ");
    }
    if(r.kind==="training_week"){
      const days=d.days||{};
      return Object.entries(days).map(([day,plan])=>day+": "+(typeof plan==="string"?plan:readableValue(plan))).join(" · ")||"Semana de treinos";
    }
    if(r.kind==="workout")return [d.activity,d.duration?d.duration+" min":"",d.notes].filter(Boolean).join(" · ");
    if(r.kind==="food")return [d.foodName||d.items,d.grams?d.grams+" g":"",d.calories?d.calories+" kcal":"",d.protein?d.protein+" g proteína":"",d.carbs?d.carbs+" g carboidratos":"",d.fat?d.fat+" g gorduras":""].filter(Boolean).join(" · ");
    if(r.kind==="wellbeing"&&d.waterMl)return "Água: "+d.waterMl+" ml"+(d.mood?" · Humor: "+d.mood:"");
    return Object.entries(d).filter(([k,v])=>k!=="exercises"&&v!==""&&v!==null&&v!==undefined).map(([k,v])=>k+": "+readableValue(v)).join(" · ");
  }
  function renderList(items,target){
    const el=$(target);
    if(!items.length){el.innerHTML='<p class="muted">Nenhum registro ainda. Comece adicionando suas atividades.</p>';return;}
    el.innerHTML=items.map(r=>'<article class="record"><div class="record-top"><strong>'+escapeHtml(labelFor(r))+'</strong><small>'+new Date(r.created_at).toLocaleString("pt-BR")+'</small></div><p>'+escapeHtml(detailsFor(r)||"Sem detalhes adicionais.")+'</p><div class="record-actions"><button type="button" class="secondary small" data-delete-record="'+escapeHtml(r.id)+'">Excluir registro</button></div></article>').join("");
  }
  // Permite excluir qualquer tipo de registro do histórico, inclusive fichas e semanas.
  document.addEventListener("click",async e=>{
    const btn=e.target.closest("[data-delete-record]");
    if(!btn)return;
    if(!client||!currentUser)return toast("Entre na sua conta primeiro.");
    const id=btn.dataset.deleteRecord, record=records.find(r=>r.id===id);
    if(!record)return;
    if(!confirm('Excluir "'+labelFor(record)+'" do histórico? Esta ação não pode ser desfeita.'))return;
    btn.disabled=true;
    const {error}=await client.from("records").delete().eq("id",id).eq("user_id",currentUser.id);
    if(error){btn.disabled=false;return toast("Não foi possível excluir: "+error.message);}
    records=records.filter(r=>r.id!==id);
    render();
    toast("Registro excluído.");
  });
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
    row.innerHTML='<div><label>Exercício</label><input name="exercise" required placeholder="Nome do exercício"></div><div><label>Séries</label><input name="sets" type="number" min="1" value="3" required></div><div><label>Repetições</label><input name="reps" required placeholder="Ex.: 8–10"></div><div><label>Carga (kg)</label><input name="load" type="number" min="0" step="0.5" placeholder="Opcional"></div><div><label>Descanso (s)</label><input name="restSeconds" type="number" min="15" max="600" step="5" value="90"></div><button type="button" class="remove-exercise" aria-label="Remover exercício">×</button>';
    exerciseRows.append(row);
  });
  exerciseRows?.addEventListener("click",e=>{if(e.target.closest(".remove-exercise")&&exerciseRows.querySelectorAll(".exercise-row").length>1)e.target.closest(".exercise-row").remove();});
  $("#plan-form")?.addEventListener("submit",async e=>{
    e.preventDefault(); if(!client||!currentUser)return toast("Entre na sua conta primeiro.");
    const fd=new FormData(e.currentTarget), names=fd.getAll("exercise"), sets=fd.getAll("sets"), reps=fd.getAll("reps"), loads=fd.getAll("load");
    const rests=fd.getAll("restSeconds");const exercises=names.map((name,i)=>({name:String(name).trim(),sets:Number(sets[i]),reps:String(reps[i]).trim(),load:loads[i]?Number(loads[i]):null,restSeconds:Number(rests[i]||90)}));
    if(!exercises.length||exercises.some(x=>!x.name||!x.reps||!x.sets))return toast("Complete os exercícios da ficha.");
    const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"plan",data:{name:String(fd.get("planName")).trim(),focus:fd.get("focus"),exercises}});
    if(error)return toast("Não foi possível salvar: "+error.message);
    e.currentTarget.reset();exerciseRows.innerHTML="";$("#add-exercise").click();toast("Ficha salva!");await loadRecords();
  });
  function renderPlans(){
    const target=$("#saved-plans-list");if(!target)return;
    const plans=records.filter(r=>r.kind==="plan");
    if(!plans.length){target.innerHTML='<p class="muted">Sua biblioteca está vazia. Salve uma ficha personalizada ou adicione um treino pronto acima.</p>';return;}
    target.innerHTML=plans.map(p=>'<article class="record saved-plan-card"><div class="record-top"><strong>'+escapeHtml(p.data?.name||"Ficha de treino")+'</strong><small>'+new Date(p.created_at).toLocaleDateString("pt-BR")+'</small></div><p>'+escapeHtml(p.data?.focus||"")+'</p><ul class="exercise-summary">'+(p.data?.exercises||[]).map(x=>'<li>'+escapeHtml(x.name)+' — '+escapeHtml(x.sets)+' × '+escapeHtml(x.reps)+(x.load?' · '+escapeHtml(x.load)+' kg':'')+'</li>').join("")+'</ul><div class="saved-plan-actions"><button type="button" class="secondary small" data-delete-plan="'+p.id+'">Excluir ficha</button></div></article>').join("");
    target.querySelectorAll("[data-delete-plan]").forEach(btn=>btn.addEventListener("click",async()=>{const planId=btn.dataset.deletePlan;const plan=plans.find(p=>p.id===planId);if(!plan)return;if(!confirm('Excluir a ficha "'+(plan.data?.name||"Ficha")+'"? Ela também será removida dos dias planejados.'))return;const {error}=await client.from("records").delete().eq("id",planId).eq("user_id",currentUser.id);if(error)return toast("Não foi possível excluir: "+error.message);const weeks=getWeeks();for(const week of weeks){const days={...(week.data.days||{})};let changed=false;Object.keys(days).forEach(day=>{if(days[day]===planId){delete days[day];changed=true;}});if(changed){const {error:updateError}=await client.from("records").update({data:{...week.data,days}}).eq("id",week.id).eq("user_id",currentUser.id);if(updateError){toast("Ficha excluída, mas não foi possível limpar um dia da semana.");break;}}}toast("Ficha excluída da biblioteca.");await loadRecords();}));
  }
  let restInterval=null,restRemaining=90;const restDisplay=$("#rest-display");
  function paintTimer(){const value=String(Math.floor(restRemaining/60)).padStart(2,"0")+":"+String(restRemaining%60).padStart(2,"0");if(restDisplay)restDisplay.textContent=value;const sessionDisplay=$("#session-rest-display");if(sessionDisplay)sessionDisplay.textContent=value;}
  $("#timer-start")?.addEventListener("click",()=>{if(restInterval)return;if(restRemaining<=0)restRemaining=90;restInterval=setInterval(()=>{restRemaining--;paintTimer();if(restRemaining<=0){clearInterval(restInterval);restInterval=null;toast("Descanso concluído!");}},1000);});
  $("#timer-reset")?.addEventListener("click",()=>{if(restInterval)clearInterval(restInterval);restInterval=null;restRemaining=90;paintTimer();});
  const renderBase=render;render=function(){renderBase();renderPlans();};renderPlans();paintTimer();


  // Semanas, biblioteca de fichas e páginas individuais de execução.
  const weekdayNames=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
  const presetData=[
    {name:"Treino A — Glúteos e posteriores",focus:"Glúteos e posteriores",exercises:[["Elevação pélvica",4,"8–12"],["Stiff",3,"10–12"],["Mesa flexora",3,"10–12"],["Cadeira abdutora",3,"15–20"],["Coice no cabo",3,"12–15"]]},
    {name:"Treino B — Quadríceps e glúteos",focus:"Quadríceps e glúteos",exercises:[["Agachamento",4,"8–10"],["Leg press",3,"10–12"],["Cadeira extensora",3,"12–15"],["Afundo",3,"10 cada perna"],["Cadeira abdutora",3,"15–20"]]},
    {name:"Treino C — Superiores",focus:"Superiores",exercises:[["Puxada frontal",3,"10–12"],["Remada baixa",3,"10–12"],["Supino com halteres",3,"10–12"],["Elevação lateral",3,"12–15"],["Tríceps na polia",3,"12–15"]]},
    {name:"Treino D — Costas e braços",focus:"Costas e bíceps",exercises:[["Remada curvada",3,"8–12"],["Puxada aberta",3,"10–12"],["Rosca direta",3,"10–12"],["Rosca martelo",3,"10–12"],["Face pull",3,"12–15"]]}
  ];
  const getPlans=()=>records.filter(r=>r.kind==="plan");
  const getWeeks=()=>records.filter(r=>r.kind==="training_week").sort((a,b)=>(a.data?.number||0)-(b.data?.number||0));
  const saveRecordData=async(id,data)=>{const {error}=await client.from("records").update({data}).eq("id",id).eq("user_id",currentUser.id);if(error){toast("Erro ao atualizar: "+error.message);return false;}await loadRecords();return true;};
  function renderWeekPlanner(){
    const target=$("#training-weeks"), presets=$("#preset-workouts");if(!target||!presets)return;
    const plans=getPlans(),weeks=getWeeks();
    const todayHost=$("#today-workout-action");
    if(todayHost){
      const todayName=weekdayNames[(new Date().getDay()+6)%7];
      const week=weeks.slice().sort((a,b)=>Number(b.data.number)-Number(a.data.number))[0];
      const planId=week?.data?.days?.[todayName],plan=plans.find(p=>p.id===planId);
      todayHost.innerHTML=plan?'<div class="today-plan-card"><strong>'+escapeHtml(plan.data.name)+'</strong><span>'+escapeHtml(plan.data.focus||"Treino")+' · Semana '+escapeHtml(week.data.number)+'</span><button type="button" id="start-today-workout">Começar meu treino →</button></div>':'<p class="muted">Nenhum treino foi programado para hoje ('+todayName+'). Abra “Minha programação” abaixo para escolher uma ficha para este dia.</p>';
      if(plan)$("#start-today-workout")?.addEventListener("click",()=>openWorkoutPage(plan.id,week.data.number,todayName));
    }
    const historyHost=$("#training-history-summary");
    if(historyHost){
      const sessions=records.filter(r=>r.kind==="workout_session").sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,5);
      historyHost.innerHTML=sessions.length?'<div class="training-history-list">'+sessions.map(r=>'<article><strong>'+escapeHtml(r.data?.plan_name||"Treino")+'</strong><span>'+escapeHtml(r.data?.focus||"")+' · '+new Date(r.created_at).toLocaleDateString("pt-BR")+'</span><small>'+(r.data?.exercises||[]).length+' exercício(s) registrados</small></article>').join("")+'</div>':'<p class="muted">Você ainda não registrou um treino concluído. Quando terminar seu primeiro, ele aparecerá aqui.</p>';
    }
    $("#week-count").textContent=weeks.length?weeks.length+" semana(s) planejada(s)":"Nenhuma semana criada";
    const weekSelect=$("#workout-week-select");
    if(weekSelect){const previous=weekSelect.value;weekSelect.innerHTML='<option value="">Sem semana definida</option>'+weeks.map(w=>'<option value="'+w.id+'">Semana '+escapeHtml(w.data.number)+'</option>').join("");if(weeks.some(w=>w.id===previous))weekSelect.value=previous;}
    presets.innerHTML=presetData.map((p,i)=>'<article class="preset-card"><strong>'+escapeHtml(p.name)+'</strong><small>'+escapeHtml(p.focus)+' · '+p.exercises.length+' exercícios</small><ul class="exercise-summary">'+p.exercises.map(x=>'<li>'+escapeHtml(x[0])+' — '+escapeHtml(x[1])+' × '+escapeHtml(x[2])+'</li>').join("")+'</ul><button type="button" class="secondary small" data-preset="'+i+'">'+(plans.some(x=>x.data?.name===p.name)?"Já está na biblioteca":"Salvar na minha biblioteca")+'</button></article>').join("");
    presets.querySelectorAll("[data-preset]").forEach(btn=>btn.addEventListener("click",async()=>{const p=presetData[Number(btn.dataset.preset)];if(plans.some(x=>x.data?.name===p.name))return toast("Essa ficha já está na sua biblioteca.");const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"plan",data:{name:p.name,focus:p.focus,exercises:p.exercises.map(x=>({name:x[0],sets:x[1],reps:x[2],load:null,restSeconds:90}))}});if(error)return toast("Não foi possível adicionar: "+error.message);toast("Ficha adicionada à biblioteca e disponível no planejamento semanal!");await loadRecords();}));
    if(!plans.length){target.innerHTML='<p class="muted">Sua semana aparecerá aqui. Primeiro salve uma ficha personalizada ou adicione um treino pronto à biblioteca; depois você poderá escolher uma ficha em cada dia.</p>';return;}if(!weeks.length){target.innerHTML='<p class="muted">Suas fichas já estão na biblioteca. Toque em “Criar nova semana” para distribuir os treinos pelos dias.</p>';return;}
    target.innerHTML=weeks.map(w=>'<details class="week-card week-accordion"><summary class="week-card-heading"><strong>Semana '+escapeHtml(w.data.number)+'</strong><small>'+weekdayNames.filter(d=>w.data.days?.[d]).length+' dia(s) planejado(s) · Toque para abrir</small></summary><div class="week-day-grid">'+weekdayNames.map(day=>'<div class="week-day-row"><span class="week-day-name">'+day+'</span><div class="week-day-choice"><select data-week="'+w.id+'" data-day="'+day+'"><option value="">Descanso / sem treino</option>'+plans.map(p=>'<option value="'+p.id+'" '+(w.data.days?.[day]===p.id?'selected':'')+'>'+escapeHtml(p.data?.focus||"Treino")+' · '+escapeHtml(p.data?.name||"Ficha")+'</option>').join("")+'</select><small>'+(w.data.days?.[day]?escapeHtml(plans.find(p=>p.id===w.data.days[day])?.data?.focus||"Grupo muscular"):"Escolha o grupo muscular e a ficha")+'</small></div>'+(w.data.days?.[day]?'<button type="button" class="open-day-button" data-open-plan="'+w.data.days[day]+'" data-week-number="'+w.data.number+'" data-day-name="'+day+'">Abrir treino →</button>':'')+'</div>').join("")+'</div></details>').join("");
    target.querySelectorAll("select[data-week]").forEach(sel=>sel.addEventListener("change",async()=>{const w=weeks.find(x=>x.id===sel.dataset.week);const days={...(w.data.days||{})};if(sel.value)days[sel.dataset.day]=sel.value;else delete days[sel.dataset.day];await saveRecordData(w.id,{...w.data,days});}));
    target.querySelectorAll("[data-open-plan]").forEach(btn=>btn.addEventListener("click",()=>openWorkoutPage(btn.dataset.openPlan,btn.dataset.weekNumber,btn.dataset.dayName)));
  }
  $("#create-week")?.addEventListener("click",async()=>{if(!client||!currentUser)return toast("Entre na sua conta primeiro.");const number=getWeeks().length+1;const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"training_week",data:{number,days:{}}});if(error)return toast("Não foi possível criar a semana: "+error.message);toast("Semana "+number+" criada!");await loadRecords();});
  function openWorkoutPage(planId,weekNumber,dayName){
    const plan=getPlans().find(p=>p.id===planId);if(!plan)return toast("Essa ficha não foi encontrada.");
    const page=$("#workout-detail-page");page.classList.remove("hidden");$("#view-workout").querySelector(".workout-builder").classList.add("hidden");
    const exercises=plan.data.exercises||[];
    page.innerHTML='<button type="button" class="secondary small" id="back-to-planner">← Voltar ao planejamento</button><p class="eyebrow" style="margin-top:22px">SEMANA '+escapeHtml(weekNumber)+' · '+escapeHtml(dayName)+'</p><h2>'+escapeHtml(plan.data.name)+'</h2><p class="muted">'+escapeHtml(plan.data.focus||"Treino")+'</p><p class="session-intro">Registre cada série separadamente. Informe a carga e as repetições que realmente conseguiu fazer.</p><div class="rest-tools session-rest-tools"><strong>Descanso entre séries</strong><div class="timer-display" id="session-rest-display">01:30</div><small class="muted">O cronômetro seguirá o descanso definido para cada exercício.</small></div><form id="session-form"><div class="session-exercises">'+exercises.map((x,i)=>{const count=Math.max(1,Math.min(12,parseInt(x.sets,10)||3));return '<article class="session-exercise"><div class="session-exercise-heading"><div><strong>'+escapeHtml(x.name)+'</strong><small>Planejado: '+escapeHtml(x.sets||count)+' séries × '+escapeHtml(x.reps||"—")+(x.load?' · '+escapeHtml(x.load)+' kg':'')+' · Descanso: '+escapeHtml(x.restSeconds||90)+' s</small><button type="button" class="secondary small exercise-rest-start" data-rest-seconds="'+escapeHtml(x.restSeconds||90)+'">Iniciar descanso '+escapeHtml(x.restSeconds||90)+' s</button></div><label class="exercise-status"><input type="checkbox" name="exercise_done_'+i+'"> Consegui concluir</label></div><div class="set-table"><div class="set-table-head"><span>Série</span><span>Repetições</span><span>Carga (kg)</span><span>Feita?</span></div>'+Array.from({length:count},(_,n)=>'<div class="set-row"><strong>'+String(n+1)+'</strong><input type="number" min="0" step="1" name="reps_'+i+'_'+n+'" placeholder="'+escapeHtml(x.reps||"Reps")+'" aria-label="Repetições da série '+(n+1)+'"><input type="number" min="0" step="0.5" name="load_'+i+'_'+n+'" placeholder="'+(x.load??"Carga")+'" aria-label="Carga da série '+(n+1)+' em kg"><label><input type="checkbox" name="set_done_'+i+'_'+n+'" aria-label="Série '+(n+1)+' concluída"></label></div>').join("")+'</div><label>Observações deste exercício</label><textarea name="note_'+i+'" rows="2" placeholder="Ex.: precisei reduzir a carga na última série..."></textarea></article>';}).join("")+'</div><label>Observações gerais do treino</label><textarea name="notes" rows="3" placeholder="Como foi o treino? Disposição, dificuldade, dores ou evolução..."></textarea><button type="submit" class="finish-workout">Concluir e salvar treino</button></form>';
    $("#back-to-planner").addEventListener("click",()=>{page.classList.add("hidden");$("#view-workout").querySelector(".workout-builder").classList.remove("hidden");});page.querySelectorAll(".exercise-rest-start").forEach(btn=>btn.addEventListener("click",()=>{if(restInterval)clearInterval(restInterval);restInterval=null;restRemaining=Math.max(15,Number(btn.dataset.restSeconds)||90);paintTimer();$("#session-rest-display")?.scrollIntoView({behavior:"smooth",block:"center"});restInterval=setInterval(()=>{restRemaining--;paintTimer();if(restRemaining<=0){clearInterval(restInterval);restInterval=null;toast("Descanso concluído!");}},1000);}));
    $("#session-form").addEventListener("submit",async e=>{
      e.preventDefault();if(!client||!currentUser)return toast("Entre na sua conta primeiro.");
      const fd=new FormData(e.currentTarget);
      const results=exercises.map((x,i)=>{const count=Math.max(1,Math.min(12,parseInt(x.sets,10)||3));const sets=Array.from({length:count},(_,n)=>({number:n+1,reps:fd.get("reps_"+i+"_"+n)||null,load:fd.get("load_"+i+"_"+n)||null,completed:fd.has("set_done_"+i+"_"+n)}));return {name:x.name,plannedSets:x.sets,plannedReps:x.reps,plannedRestSeconds:x.restSeconds||90,sets,completed:fd.has("exercise_done_"+i),note:fd.get("note_"+i)||""};});
      const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"workout_session",data:{plan_id:plan.id,plan_name:plan.data.name,week:Number(weekNumber),day:dayName,focus:plan.data.focus,exercises:results,notes:fd.get("notes")||"",completed:true,completed_at:new Date().toISOString()}});
      if(error)return toast("Não foi possível salvar: "+error.message);
      toast("Treino concluído e registrado! 🎉");celebrateAvatar();await loadRecords();page.classList.add("hidden");$("#view-workout").querySelector(".workout-builder").classList.remove("hidden");
    });
    page.scrollIntoView({behavior:"smooth",block:"start"});
  }
  const renderWorkoutBase=render;render=function(){renderWorkoutBase();renderWeekPlanner();};
  renderWeekPlanner();




  // Biblioteca inicial de exercícios: consulta local, sem depender de imagens externas.
  const exerciseLibrary=[
    {name:"Elevação pélvica",muscles:["Glúteos","Posteriores"],equipment:"Banco e barra ou máquina",steps:["Apoie a parte inferior das escápulas no banco e mantenha os pés firmes no chão.","Desça o quadril com controle, sem perder a estabilidade do tronco.","Empurre o chão e eleve o quadril até alinhar tronco e coxas, contraindo os glúteos."],tip:"Evite hiperestender a lombar no topo.",zone:"glutes",pose:"hip"},
    {name:"Agachamento",muscles:["Quadríceps","Glúteos"],equipment:"Peso corporal, halter ou barra",steps:["Afaste os pés aproximadamente na largura dos ombros.","Flexione quadris e joelhos, mantendo os pés apoiados.","Suba empurrando o chão e mantendo os joelhos alinhados aos pés."],tip:"Use uma amplitude confortável e mantenha o tronco firme.",zone:"legs",pose:"squat"},
    {name:"Leg press",muscles:["Quadríceps","Glúteos"],equipment:"Máquina leg press",steps:["Apoie as costas e posicione os pés na plataforma.","Desça a plataforma até onde consiga manter o quadril apoiado.","Empurre sem travar bruscamente os joelhos."],tip:"Não deixe a lombar arredondar no final da descida.",zone:"legs",pose:"press"},
    {name:"Stiff",muscles:["Posteriores","Glúteos"],equipment:"Halteres ou barra",steps:["Fique em pé com os pesos próximos às coxas.","Leve o quadril para trás com joelhos levemente flexionados.","Desça mantendo a coluna neutra e suba contraindo glúteos."],tip:"O movimento começa no quadril; não force a descida.",zone:"backlegs",pose:"hinge"},
    {name:"Mesa flexora",muscles:["Posteriores"],equipment:"Máquina mesa flexora",steps:["Ajuste o rolo próximo aos tornozelos.","Flexione os joelhos levando os calcanhares em direção aos glúteos.","Retorne devagar sem soltar o peso."],tip:"Evite tirar o quadril do apoio.",zone:"backlegs",pose:"curl"},
    {name:"Cadeira extensora",muscles:["Quadríceps"],equipment:"Máquina extensora",steps:["Ajuste o encosto e posicione o rolo na parte inferior das pernas.","Estenda os joelhos de forma controlada.","Retorne lentamente à posição inicial."],tip:"Não use impulso para levantar a carga.",zone:"legs",pose:"extend"},
    {name:"Cadeira abdutora",muscles:["Glúteos"],equipment:"Máquina abdutora",steps:["Sente-se com as costas apoiadas e joelhos junto às almofadas.","Afaste as pernas contra a resistência.","Retorne devagar sem deixar os pesos baterem."],tip:"Mantenha o tronco estável durante o movimento.",zone:"glutes",pose:"abduct"},
    {name:"Coice no cabo",muscles:["Glúteos"],equipment:"Polia baixa e tornozeleira",steps:["Prenda a tornozeleira e segure no apoio.","Leve a perna para trás sem girar o quadril.","Volte devagar, mantendo o abdômen firme."],tip:"Use carga que permita controlar todo o percurso.",zone:"glutes",pose:"kick"},
    {name:"Puxada frontal",muscles:["Costas","Bíceps"],equipment:"Polia alta e barra",steps:["Segure a barra um pouco além da largura dos ombros.","Puxe em direção à parte superior do peito, levando os cotovelos para baixo.","Retorne com controle, sem balançar o tronco."],tip:"Não puxe a barra atrás da nuca.",zone:"back",pose:"pull"},
    {name:"Remada baixa",muscles:["Costas","Bíceps"],equipment:"Máquina ou polia baixa",steps:["Sente-se com o tronco firme e braços estendidos.","Puxe a alça em direção ao abdômen, aproximando as escápulas.","Estenda os braços lentamente."],tip:"Evite embalar o corpo para mover a carga.",zone:"back",pose:"row"},
    {name:"Supino com halteres",muscles:["Peito","Tríceps","Ombros"],equipment:"Banco e halteres",steps:["Deite no banco com os pés apoiados.","Desça os halteres ao lado do peito com punhos alinhados.","Empurre para cima sem bater os halteres."],tip:"Mantenha as escápulas apoiadas e controle a descida.",zone:"chest",pose:"press"},
    {name:"Elevação lateral",muscles:["Ombros"],equipment:"Halteres",steps:["Fique em pé com halteres ao lado do corpo.","Eleve os braços lateralmente até próximo da altura dos ombros.","Desça devagar mantendo cotovelos levemente flexionados."],tip:"Evite encolher os ombros ou usar impulso.",zone:"shoulders",pose:"raise"},
    {name:"Rosca direta",muscles:["Bíceps"],equipment:"Barra ou halteres",steps:["Segure a barra com cotovelos próximos ao tronco.","Flexione os cotovelos levando o peso em direção aos ombros.","Desça lentamente até quase estender os braços."],tip:"Mantenha o tronco parado.",zone:"arms",pose:"curl"},
    {name:"Tríceps na polia",muscles:["Tríceps"],equipment:"Polia alta e corda ou barra",steps:["Mantenha os cotovelos junto ao corpo.","Estenda os cotovelos empurrando a alça para baixo.","Retorne devagar sem deixar os cotovelos avançarem."],tip:"Movimente o antebraço, mantendo o braço estável.",zone:"arms",pose:"push"}
  ];
  function exerciseIllustration(item){
    const hot=item.zone==="glutes"||item.zone==="backlegs"?"#c98778":item.zone==="legs"?"#c98778":item.zone==="back"?"#8caa91":item.zone==="chest"?"#d7a66e":item.zone==="shoulders"?"#d7a66e":"#b49acb";
    const back=item.zone==="back"?"#8caa91":"#c8b8a7", torso=item.zone==="chest"?"#d7a66e":"#c8b8a7";
    return '<svg viewBox="0 0 180 116" role="img" aria-label="Ilustração 2D dos músculos trabalhados em '+escapeHtml(item.name)+'"><path d="M12 101H168" stroke="#e8ded2" stroke-width="2" stroke-linecap="round"/><circle cx="90" cy="17" r="10" fill="#d99b73"/><path d="M79 29 Q90 24 101 29 L108 60 Q90 69 72 60Z" fill="'+(item.zone==="back"?back:torso)+'" stroke="#8c7765" stroke-width="1.4"/><path d="M76 34L57 58L48 79M104 34L123 58L132 79" fill="none" stroke="#d99b73" stroke-width="8" stroke-linecap="round"/><path d="M81 61L72 86L68 101M99 61L108 86L112 101" fill="none" stroke="'+(item.zone==="glutes"||item.zone==="legs"||item.zone==="backlegs"?hot:"#d99b73")+'" stroke-width="11" stroke-linecap="round"/><path d="M77 47Q90 54 103 47" fill="none" stroke="'+(item.zone==="glutes"?hot:"#a78d78")+'" stroke-width="5" stroke-linecap="round"/><path d="M43 79L53 79M127 79L137 79" stroke="#8c7765" stroke-width="3" stroke-linecap="round"/><circle cx="90" cy="17" r="10" fill="none" stroke="#8c7765" stroke-width="1"/><text x="90" y="112" text-anchor="middle" font-size="7" fill="#8c7765">MÚSCULOS EM DESTAQUE</text></svg>';
  }
  function renderExerciseLibrary(){
    const grid=$("#exercise-library-grid");if(!grid)return;
    const query=($("#exercise-search")?.value||"").trim().toLocaleLowerCase("pt-BR"),muscle=$("#exercise-muscle-filter")?.value||"Todos";
    const found=exerciseLibrary.filter(x=>(muscle==="Todos"||x.muscles.includes(muscle))&&[x.name,x.equipment,...x.muscles].join(" ").toLocaleLowerCase("pt-BR").includes(query));
    $("#exercise-library-count").textContent=found.length+" exercício(s) encontrado(s)";
    grid.innerHTML=found.length?found.map((x,i)=>'<details class="exercise-library-card"><summary><div class="exercise-art">'+exerciseIllustration(x)+'</div><div class="exercise-card-copy"><strong>'+escapeHtml(x.name)+'</strong><span>'+escapeHtml(x.muscles.join(" · "))+'</span><small>'+escapeHtml(x.equipment)+'</small><em>Ver execução ↓</em></div></summary><div class="exercise-instructions"><strong>Como executar</strong><ol>'+x.steps.map(step=>'<li>'+escapeHtml(step)+'</li>').join("")+'</ol><p><b>Dica:</b> '+escapeHtml(x.tip)+'</p></div></details>').join(""):'<p class="muted">Nenhum exercício encontrado. Tente outro nome ou grupo muscular.</p>';
  }
  $("#exercise-search")?.addEventListener("input",renderExerciseLibrary);
  $("#exercise-muscle-filter")?.addEventListener("change",renderExerciseLibrary);
  renderExerciseLibrary();



  // Comparativo contínuo de desempenho por exercício, usando somente séries registradas.
  let selectedProgressExercise="";
  function renderWorkoutProgress(){
    const host=$("#workout-progress-tracker");if(!host)return;
    const sessions=records.filter(r=>r.kind==="workout_session").slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
    const names=[...new Set(sessions.flatMap(s=>(s.data?.exercises||[]).map(e=>e.name).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    if(!names.length){host.innerHTML='<div class="progress-empty"><strong>Seu progresso começa no primeiro treino registrado.</strong><p class="muted">Depois de salvar sessões, você poderá escolher um exercício e comparar suas séries, repetições e cargas.</p></div>';return;}
    if(!names.includes(selectedProgressExercise))selectedProgressExercise=names[0];
    const chosen=sessions.map(session=>({session,exercise:(session.data?.exercises||[]).find(e=>e.name===selectedProgressExercise)})).filter(x=>x.exercise);
    const validSets=chosen.flatMap(x=>(x.exercise.sets||[]).filter(set=>set.completed).map(set=>({date:x.session.created_at,reps:Number(set.reps)||0,load:Number(set.load)||0,week:x.session.data?.week,day:x.session.data?.day})));
    const last=chosen[chosen.length-1],previous=chosen.length>1?chosen[chosen.length-2]:null;
    const bestLoad=validSets.reduce((max,x)=>Math.max(max,x.load),0),bestReps=validSets.reduce((max,x)=>Math.max(max,x.reps),0);
    const latestLoad=last?(last.exercise.sets||[]).filter(x=>x.completed&&Number(x.load)>0).reduce((m,x)=>Math.max(m,Number(x.load)),0):0;
    const priorLoad=previous?(previous.exercise.sets||[]).filter(x=>x.completed&&Number(x.load)>0).reduce((m,x)=>Math.max(m,Number(x.load)),0):0;
    const delta=latestLoad&&priorLoad?latestLoad-priorLoad:null;
    host.innerHTML='<div class="progress-tracker-heading"><div><p class="eyebrow">EVOLUÇÃO POR EXERCÍCIO</p><h4>Compare seu desempenho</h4></div><select id="progress-exercise-select" aria-label="Escolher exercício">'+names.map(n=>'<option value="'+escapeHtml(n)+'" '+(n===selectedProgressExercise?'selected':'')+'>'+escapeHtml(n)+'</option>').join("")+'</select></div>'+
      '<div class="progress-stat-grid"><article><small>Maior carga registrada</small><strong>'+bestLoad.toLocaleString("pt-BR")+' kg</strong></article><article><small>Maior número de repetições</small><strong>'+bestReps.toLocaleString("pt-BR")+'</strong></article><article><small>Sessões com este exercício</small><strong>'+chosen.length+'</strong></article></div>'+
      (delta===null?'<p class="tiny muted">Registre carga em duas sessões para comparar a evolução da carga máxima de cada treino.</p>':'<p class="progress-delta '+(delta>0?'up':delta<0?'down':'same')+'">Última sessão x anterior: '+(delta>0?'+':'')+delta.toLocaleString("pt-BR")+' kg na maior carga registrada.</p>')+
      '<div class="progress-session-list">'+chosen.slice().reverse().map(({session,exercise})=>{const sets=exercise.sets||[],done=sets.filter(x=>x.completed),date=new Date(session.created_at).toLocaleDateString("pt-BR");return '<details class="progress-session"><summary><strong>'+date+'</strong><span>'+escapeHtml(session.data?.day||"Treino")+(session.data?.week?' · Semana '+escapeHtml(session.data.week):'')+'</span><small>'+done.length+'/'+sets.length+' séries concluídas</small></summary><div class="progress-set-table"><div><b>Série</b><b>Repetições</b><b>Carga</b><b>Status</b></div>'+sets.map((set,i)=>'<div><span>'+ (i+1)+'</span><span>'+escapeHtml(set.reps||"—")+'</span><span>'+escapeHtml(set.load||"—")+' kg</span><span>'+(set.completed?'Concluída':'Não concluída')+'</span></div>').join("")+'</div>'+(exercise.note?'<p class="tiny muted">'+escapeHtml(exercise.note)+'</p>':'')+'</details>';}).join("")+'</div>';
    $("#progress-exercise-select")?.addEventListener("change",e=>{selectedProgressExercise=e.target.value;renderWorkoutProgress();});
  }
  const renderWithProgress=render;render=function(){renderWithProgress();renderWorkoutProgress();};

  // Calendário mensal: marca todos os dias com registros reais da conta.
  let calendarCursor=new Date();calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),1);
  let selectedCalendarDate=null;
  const localDateKey=d=>{const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");};
  const recordDateKey=r=>localDateKey(r.created_at);
  function renderCalendar(){
    const grid=$("#calendar-grid"),title=$("#calendar-month");if(!grid||!title)return;
    const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
    title.textContent=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric"}).format(calendarCursor);
    const first=new Date(y,m,1),offset=(first.getDay()+6)%7,total=new Date(y,m+1,0).getDate();
    const byDay={};records.filter(r=>!["plan","training_week"].includes(r.kind)).forEach(r=>{const k=recordDateKey(r);(byDay[k]??=[]).push(r);});
    const cells=[];for(let i=0;i<offset;i++)cells.push('<span class="calendar-empty"></span>');
    for(let d=1;d<=total;d++){const key=localDateKey(new Date(y,m,d)),items=byDay[key]||[],types=[...new Set(items.map(r=>r.kind==="workout_session"?"workout":r.kind))],today=key===localDateKey(new Date()),done=items.some(r=>r.kind==="workout_session"||r.kind==="workout"||r.kind==="wellbeing"&&r.data?.completed);cells.push('<button type="button" class="calendar-day '+(items.length?'has-records ':'')+(done?'is-completed ':'')+(today?'is-today ':'')+(selectedCalendarDate===key?'is-selected':'')+'" data-calendar-date="'+key+'"><span>'+d+'</span><i class="calendar-dots">'+types.map(t=>'<b class="dot-'+(t==="workout"?"workout":t==="food"?"food":t==="body"?"body":"well")+'"></b>').join("")+'</i></button>');}
    grid.innerHTML=cells.join("");
    const monthRecords=Object.entries(byDay).filter(([key])=>key.startsWith(y+"-"+String(m+1).padStart(2,"0"))).flatMap(([,items])=>items);
    const workoutDays=[...new Set(monthRecords.filter(r=>r.kind==="workout_session"||r.kind==="workout").map(recordDateKey))].sort();
    const monthSummary=$("#calendar-month-summary");
    if(monthSummary){
      let streak=0,cursor=new Date();cursor.setHours(0,0,0,0);
      if(!byDay[localDateKey(cursor)]?.some(r=>r.kind==="workout_session"||r.kind==="workout"))cursor.setDate(cursor.getDate()-1);
      while(streak<366&&byDay[localDateKey(cursor)]?.some(r=>r.kind==="workout_session"||r.kind==="workout")){streak++;cursor.setDate(cursor.getDate()-1);}
      const activeDays=new Set(monthRecords.map(recordDateKey)).size;
      monthSummary.innerHTML='<article><small>Dias com registros</small><strong>'+activeDays+'</strong></article><article><small>Treinos no mês</small><strong>'+workoutDays.length+'</strong></article><article><small>Registros no mês</small><strong>'+monthRecords.length+'</strong></article><article><small>Sequência atual</small><strong>'+streak+' dia(s)</strong></article>';
    }
    grid.querySelectorAll("[data-calendar-date]").forEach(btn=>btn.addEventListener("click",()=>{selectedCalendarDate=btn.dataset.calendarDate;renderCalendar();renderCalendarDay(selectedCalendarDate,byDay[selectedCalendarDate]||[]);}));
    if(selectedCalendarDate){const dayItems=byDay[selectedCalendarDate]||[];renderCalendarDay(selectedCalendarDate,dayItems);}
  }
  function renderCalendarDay(key,items){
    const el=$("#calendar-day-detail");if(!el)return;
    const date=new Date(key+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
    el.innerHTML='<strong>'+escapeHtml(date)+'</strong>'+(items.length?'<ul>'+items.map(r=>'<li><span class="calendar-kind kind-'+(r.kind==="workout"||r.kind==="workout_session"?"workout":r.kind==="food"?"food":r.kind==="body"?"body":"well")+'"></span><span>'+escapeHtml(labelFor(r))+'</span><small>'+new Date(r.created_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+'</small></li>').join("")+'</ul>':'<p class="muted">Nenhum registro neste dia.</p>');
  }
  $("#calendar-prev")?.addEventListener("click",()=>{calendarCursor.setMonth(calendarCursor.getMonth()-1);renderCalendar();});
  $("#calendar-next")?.addEventListener("click",()=>{calendarCursor.setMonth(calendarCursor.getMonth()+1);renderCalendar();});
  // Cálculos baseados nos valores efetivamente informados, sem estimar medidas ausentes.
  const metricFields=[["weight","Peso","kg"],["waist","Cintura","cm"],["abdomen","Abdômen","cm"],["hip","Quadril","cm"],["glutes","Glúteos","cm"],["thighs","Coxas","cm"],["calves","Panturrilhas","cm"],["arms","Braços","cm"],["bodyFat","Gordura corporal","%"]];
  function renderEvolution(){
    const allEntries=records.filter(r=>r.kind==="body").slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
    const weekKey=date=>{const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10);};
    const weeklyMap=new Map();allEntries.forEach(r=>weeklyMap.set(weekKey(r.created_at),r));
    const entries=[...weeklyMap.values()].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
    const summary=$("#evolution-summary"),comparison=$("#measurement-comparison"),chart=$("#weight-chart");
    if(!summary||!comparison||!chart)return;
    if(!entries.length){summary.innerHTML='<p class="muted">Ainda não há medidas registradas. Adicione seu primeiro registro acima para começar a acompanhar as mudanças.</p>';comparison.innerHTML="";chart.innerHTML='<p class="muted">O gráfico aparecerá após dois registros de peso.</p>';$("#weight-chart-caption").textContent="Aguardando registros";return;}
    const cards=[];
    metricFields.forEach(([key,label,unit])=>{const valid=entries.filter(r=>r.data?.[key]!==undefined&&r.data[key]!==""&&Number.isFinite(Number(r.data[key])));if(!valid.length)return;const first=Number(valid[0].data[key]),last=Number(valid[valid.length-1].data[key]),diff=last-first,sign=diff>0?"+":"";cards.push({key,label,unit,first,last,diff,firstDate:valid[0].created_at,lastDate:valid[valid.length-1].created_at,count:valid.length});});
    summary.innerHTML=cards.map(x=>'<article class="evolution-stat"><small>'+x.label+'</small><strong>'+x.last.toLocaleString("pt-BR")+" "+x.unit+'</strong><span class="'+(x.diff===0?'unchanged':'changed')+'">'+(x.diff>0?"+":"")+x.diff.toLocaleString("pt-BR",{maximumFractionDigits:1})+" "+x.unit+'</span><small class="muted">'+(x.first!==0?((x.diff>0?"+":"")+(x.diff/x.first*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"% desde o início"):"Percentual indisponível")+'</small></article>').join("");

    const weeklyHost=$("#weekly-evolution-history");
    if(weeklyHost){
      const weeklyRows=entries.slice().reverse().map((entry,index,arr)=>{
        const prior=arr[index+1];
        const fields=metricFields.filter(([key])=>entry.data?.[key]!==undefined&&entry.data[key]!==""&&Number.isFinite(Number(entry.data[key])));
        const date=new Date(entry.created_at);
        const deltas=fields.map(([key,label,unit])=>{const old=prior?.data?.[key];if(old===undefined||old===""||!Number.isFinite(Number(old)))return "";const diff=Number(entry.data[key])-Number(old);return '<span class="weekly-delta '+(diff===0?'unchanged':'changed')+'">'+label+': '+(diff>0?'+':'')+diff.toLocaleString("pt-BR",{maximumFractionDigits:1})+' '+unit+'</span>';}).filter(Boolean).slice(0,5).join("");
        return '<article class="weekly-evolution-card"><div class="weekly-evolution-date"><strong>'+date.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"})+'</strong><small>Registro semanal</small></div><div class="weekly-evolution-values">'+fields.map(([key,label,unit])=>'<span><small>'+label+'</small><b>'+Number(entry.data[key]).toLocaleString("pt-BR",{maximumFractionDigits:1})+' '+unit+'</b></span>').join("")+'</div>'+(deltas?'<div class="weekly-evolution-deltas">'+deltas+'</div>':'<small class="muted">Primeiro registro semanal para comparação.</small>')+(entry.data.notes?'<p class="tiny muted">'+escapeHtml(entry.data.notes)+'</p>':'')+'</article>';
      });
      weeklyHost.innerHTML=weeklyRows.length?weeklyRows.join(""):'<p class="muted">Seu histórico semanal aparecerá aqui.</p>';
    }
    comparison.innerHTML='<div class="comparison-heading"><strong>Comparação detalhada</strong><small>Primeiro × mais recente</small></div><div class="comparison-table">'+cards.map(x=>'<div class="comparison-row"><span>'+x.label+'</span><span>'+x.first.toLocaleString("pt-BR")+' '+x.unit+'</span><span>→</span><strong>'+x.last.toLocaleString("pt-BR")+' '+x.unit+'</strong><em class="'+(x.diff===0?'unchanged':'changed')+'">'+(x.diff>0?"+":"")+x.diff.toLocaleString("pt-BR",{maximumFractionDigits:1})+'</em></div>').join("")+'</div>';
    const weights=entries.filter(r=>r.data?.weight!==undefined&&r.data.weight!==""&&Number.isFinite(Number(r.data.weight)));
    if(weights.length<2){chart.innerHTML='<p class="muted">Registre o peso em pelo menos duas datas para montar o gráfico.</p>';$("#weight-chart-caption").textContent=weights.length?"1 registro":"Aguardando registros";return;}
    const vals=weights.map(r=>({v:Number(r.data.weight),date:new Date(r.created_at)})),min=Math.min(...vals.map(x=>x.v)),max=Math.max(...vals.map(x=>x.v)),range=max-min||1,w=560,h=180,pad=24;
    const pts=vals.map((x,i)=>({x:pad+(vals.length===1?0:i*(w-2*pad)/(vals.length-1)),y:h-pad-((x.v-min)/range)*(h-2*pad),...x}));
    const poly=pts.map(p=>p.x+","+p.y).join(" ");
    chart.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Gráfico da evolução do peso"><line x1="'+pad+'" y1="'+(h-pad)+'" x2="'+(w-pad)+'" y2="'+(h-pad)+'" stroke="#e7ddd1" stroke-width="1"/><polyline points="'+poly+'" fill="none" stroke="#8b6b50" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4.5" fill="#8b6b50"><title>'+p.v+' kg · '+p.date.toLocaleDateString("pt-BR")+'</title></circle>').join("")+'</svg><div class="chart-endpoints"><span>'+vals[0].v.toLocaleString("pt-BR")+' kg · '+vals[0].date.toLocaleDateString("pt-BR")+'</span><span>'+vals[vals.length-1].v.toLocaleString("pt-BR")+' kg · '+vals[vals.length-1].date.toLocaleDateString("pt-BR")+'</span></div>';
    $("#weight-chart-caption").textContent=weights.length+" registros de peso";
  }
  const renderWithCalendar=render;render=function(){renderWithCalendar();renderCalendar();renderEvolution();};
  renderCalendar();renderEvolution();


  const localKey=date=>{const d=new Date(date);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  function renderFoodDaily(){
    const host=$("#food-daily-chart");if(!host)return;const today=localKey(new Date()),foods=records.filter(r=>r.kind==="food"&&localKey(r.created_at)===today),total=foods.reduce((n,r)=>n+(Number(r.data?.calories)||0),0),limit=1800,pct=Math.min(100,total/limit*100);
    const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=localKey(d);return {key,label:d.toLocaleDateString("pt-BR",{weekday:"short"}).replace(".",""),value:records.filter(r=>r.kind==="food"&&localKey(r.created_at)===key).reduce((n,r)=>n+(Number(r.data?.calories)||0),0)};});
    host.innerHTML='<div class="kcal-today"><div><small>CONSUMIDO HOJE</small><strong>'+total.toLocaleString("pt-BR")+' <span>kcal</span></strong><small>'+(total<=limit?'Restam '+(limit-total).toLocaleString("pt-BR")+' kcal':'Acima do limite em '+(total-limit).toLocaleString("pt-BR")+' kcal')+'</small></div><div class="kcal-ring" style="--kcal-progress:'+pct+'%"><span>'+Math.round(pct)+'%</span></div></div><div class="kcal-progress"><span style="width:'+pct+'%"></span></div><p class="tiny muted">Limite de acompanhamento configurado: 1.800 kcal por dia.</p><div class="kcal-week-bars">'+days.map(x=>'<div class="kcal-day"><div class="kcal-bar-track"><span style="height:'+Math.min(100,x.value/limit*100)+'%"></span></div><small>'+escapeHtml(x.label)+'</small><b>'+x.value+'</b></div>').join("")+'</div>';
  }

  function renderFoodDetails(){
    const today=localKey(new Date()), foods=records.filter(r=>r.kind==="food"&&localKey(r.created_at)===today);
    const totals={calories:0,protein:0,carbs:0,fat:0};
    foods.forEach(r=>Object.keys(totals).forEach(k=>totals[k]+=Number(r.data?.[k])||0));
    const macro=$("#food-macro-summary");
    if(macro)macro.innerHTML='<div class="macro-total-grid">'+[['protein','Proteínas','g'],['carbs','Carboidratos','g'],['fat','Gorduras','g']].map(([k,label,unit])=>'<article><small>'+label+'</small><strong>'+totals[k].toLocaleString("pt-BR",{maximumFractionDigits:1})+' '+unit+'</strong></article>').join("")+'</div><p class="tiny muted">Calorias registradas: '+totals.calories.toLocaleString("pt-BR")+' kcal. Os totais consideram apenas os nutrientes que você informou.</p>';
    const list=$("#food-today-list");
    if(list)list.innerHTML=foods.length?foods.slice().reverse().map(r=>'<article class="food-detail-row"><div><strong>'+escapeHtml(r.data?.foodName||"Alimento")+'</strong><small>'+escapeHtml(r.data?.meal||"Refeição")+' · '+escapeHtml(r.data?.grams||"—")+' g</small></div><div class="food-detail-nutrients"><b>'+Number(r.data?.calories||0)+' kcal</b><small>P '+(Number(r.data?.protein)||0)+' g · C '+(Number(r.data?.carbs)||0)+' g · G '+(Number(r.data?.fat)||0)+' g</small></div></article>').join(""):'<p class="muted">Nenhum alimento registrado hoje.</p>';
    const week=$("#food-week-history");
    if(week){
      const days=Array.from({length:7},(_,i)=>{const date=new Date();date.setDate(date.getDate()-(6-i));const key=localKey(date);const day=records.filter(r=>r.kind==="food"&&localKey(r.created_at)===key);return {date,key,count:day.length,kcal:day.reduce((n,r)=>n+(Number(r.data?.calories)||0),0),p:day.reduce((n,r)=>n+(Number(r.data?.protein)||0),0),c:day.reduce((n,r)=>n+(Number(r.data?.carbs)||0),0),f:day.reduce((n,r)=>n+(Number(r.data?.fat)||0),0)};});
      week.innerHTML='<div class="food-week-grid">'+days.map(d=>'<article><small>'+d.date.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit"}).replace(".","")+'</small><strong>'+d.kcal.toLocaleString("pt-BR")+' kcal</strong><span>'+d.count+' alimento(s)</span><small>P '+d.p.toLocaleString("pt-BR",{maximumFractionDigits:1})+' · C '+d.c.toLocaleString("pt-BR",{maximumFractionDigits:1})+' · G '+d.f.toLocaleString("pt-BR",{maximumFractionDigits:1})+'</small></article>').join("")+'</div>';
    }
  }

  function renderWater(){
    const host=$("#water-progress");if(!host)return;const today=localKey(new Date()),entries=records.filter(r=>r.kind==="wellbeing"&&localKey(r.created_at)===today&&Number(r.data?.waterMl)>0),ml=entries.reduce((n,r)=>n+Number(r.data.waterMl),0),litres=ml/1000,goal=2000,pct=Math.min(100,ml/goal*100);
    host.innerHTML='<div class="water-dashboard"><div class="water-glass" role="img" aria-label="'+ml+' ml de água de 2.000 ml"><div class="water-fill" style="height:'+pct+'%"></div><span>💧</span></div><div class="water-stats"><small>ÁGUA DE HOJE</small><strong>'+litres.toLocaleString("pt-BR",{maximumFractionDigits:2})+' L</strong><p>'+ml.toLocaleString("pt-BR")+' ml de 2.000 ml</p><div class="water-progress-track"><span style="width:'+pct+'%"></span></div><b>'+(ml>=goal?'Referência diária alcançada! ✨':Math.round(pct)+'% da referência diária')+'</b><small>Faltam '+Math.max(0,goal-ml)+' ml para 2 L.</small></div></div><div class="water-entry-list">'+(entries.length?entries.map(r=>'<span>'+Number(r.data.waterMl)+' ml · '+new Date(r.created_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+'</span>').join(""):'<small class="muted">Seus registros de água aparecerão aqui.</small>')+'</div>';
  }
  $("#water-form")?.addEventListener("submit",async e=>{e.preventDefault();if(!client||!currentUser)return toast("Entre na sua conta primeiro.");const ml=Number(new FormData(e.currentTarget).get("waterMl"));if(!ml||ml<1)return toast("Informe quantos ml você bebeu.");const {error}=await client.from("records").insert({user_id:currentUser.id,kind:"wellbeing",data:{waterMl:ml}});if(error)return toast("Não foi possível salvar a água: "+error.message);e.currentTarget.reset();toast(ml+" ml adicionados!");await loadRecords();});

  function renderWellbeingHistory(){
    const host=$("#wellbeing-weekly-history");if(!host)return;
    const today=new Date();today.setHours(0,0,0,0);
    const days=Array.from({length:7},(_,i)=>{const date=new Date(today);date.setDate(today.getDate()-(6-i));const key=localKey(date);const dayRecords=records.filter(r=>localKey(r.created_at)===key);const wellbeing=dayRecords.filter(r=>r.kind==="wellbeing"&&(r.data?.sleepHours!==undefined||r.data?.mood||r.data?.energy));const water=dayRecords.filter(r=>r.kind==="wellbeing"&&Number(r.data?.waterMl)>0).reduce((n,r)=>n+Number(r.data.waterMl),0);const latest=wellbeing[wellbeing.length-1];const sleep=wellbeing.map(r=>Number(r.data?.sleepHours)).filter(Number.isFinite);return {date,key,water,entry:latest?.data||null,sleep:sleep.length?sleep[sleep.length-1]:null};});
    const logged=days.filter(d=>d.entry),sleepValues=logged.map(d=>d.sleep).filter(v=>v!==null),avg=sleepValues.length?sleepValues.reduce((a,b)=>a+b,0)/sleepValues.length:null;
    const moodCount=logged.filter(d=>d.entry.mood).length,energyCount=logged.filter(d=>d.entry.energy).length,totalWater=days.reduce((n,d)=>n+d.water,0),maxWater=Math.max(2000,...days.map(d=>d.water));
    host.innerHTML='<div class="wellbeing-week-stats"><article><small>Média de sono</small><strong>'+(avg===null?'—':avg.toLocaleString("pt-BR",{maximumFractionDigits:1})+' h')+'</strong></article><article><small>Registros de humor</small><strong>'+moodCount+'/7</strong></article><article><small>Registros de disposição</small><strong>'+energyCount+'/7</strong></article><article><small>Água na semana</small><strong>'+(totalWater/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+' L</strong></article></div>'+
    '<div class="wellbeing-water-week"><strong>Hidratação por dia</strong><div class="wellbeing-water-bars">'+days.map(d=>'<div class="wellbeing-water-day"><div class="wellbeing-water-track"><span style="height:'+Math.min(100,d.water/maxWater*100)+'%"></span></div><small>'+d.date.toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","")+'</small><b>'+d.water+'</b></div>').join("")+'</div><p class="tiny muted">A referência de 2.000 ml é ilustrativa; sua necessidade individual pode ser diferente.</p></div>'+
    '<div class="wellbeing-day-list">'+days.slice().reverse().map(d=>'<article><div><strong>'+d.date.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"})+'</strong><small>'+(d.entry?'Registro de bem-estar':'Sem registro de bem-estar')+'</small></div><div class="wellbeing-day-values">'+(d.entry?'<span>Humor: '+escapeHtml(d.entry.mood||'—')+'</span><span>Disposição: '+escapeHtml(d.entry.energy||'—')+'</span><span>Sono: '+(d.sleep===null?'—':d.sleep.toLocaleString("pt-BR")+' h')+'</span><span>Qualidade: '+escapeHtml(d.entry.sleepQuality||'—')+'</span>':'<span>—</span>')+'<span>Água: '+d.water.toLocaleString("pt-BR")+' ml</span></div>'+(d.entry?.notes?'<p class="tiny muted">'+escapeHtml(d.entry.notes)+'</p>':'')+'</article>').join("")+'</div>';
  }

  const renderDailyPanels=render;render=function(){renderDailyPanels();renderFoodDaily();renderFoodDetails();renderWater();renderWellbeingHistory();};renderFoodDaily();renderFoodDetails();renderWater();renderWellbeingHistory();
  if (client) {
    client.auth.getSession().then(({ data, error }) => {
      if (error) message("Não foi possível verificar sua sessão: " + error.message);
      else if (data.session?.user) showApp(data.session.user);
    }).catch(error => message("Falha ao verificar a sessão: " + (error?.message || "erro desconhecido")));
    client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) showApp(session.user);
      else if (currentUser) { currentUser = null; records = []; app.classList.add("hidden"); authScreen.classList.remove("hidden"); }
    });
  }
})();