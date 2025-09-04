<script>
window.PlayerAuth = {
  // ---- storage ----
  get token(){ return localStorage.getItem('player_token') || ''; },
  set token(v){ if(v) localStorage.setItem('player_token', v); else localStorage.removeItem('player_token'); },
  get user(){ try{ return JSON.parse(localStorage.getItem('player_user')||'null'); }catch{ return null; } },
  set user(u){ if(u) localStorage.setItem('player_user', JSON.stringify(u)); else localStorage.removeItem('player_user'); },

  // ---- fetch helper (Bearer) + fallback mock ----
  async api(url, opts={}){
    const headers = Object.assign({}, opts.headers||{}, this.token ? {Authorization: 'Bearer '+this.token} : {});
    try{
      const res = await fetch(url, Object.assign({}, opts, {headers}));
      if(!res.ok) throw new Error((await res.text())||('HTTP '+res.status));
      const ct = res.headers.get('content-type')||'';
      return ct.includes('application/json') ? await res.json() : await res.text();
    }catch(e){
      // fallback mock p/ desenvolvimento local sem backend:
      return this._mock(url, opts);
    }
  },

  async login(email, password){
    try{
      const data = await this.api('/api/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password})});
      if(data && data.token){ this.token = data.token; this.user = data.user||null; return {ok:true}; }
      throw new Error('Resposta inválida');
    }catch(e){
      // mock: token fake se pass "demo"
      if(password==='demo'){ this.token='mock.'+btoa(email); this.user={id:'u_'+Date.now(), email, name: email.split('@')[0]}; return {ok:true, mock:true}; }
      return {ok:false, error:e.message||'Falha no login'};
    }
  },

  async signup({email, name, password}){
    try{
      const data = await this.api('/api/users', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,name,password})});
      // após criar conta, faz login
      const li = await this.login(email, password);
      if(li.ok) return {ok:true};
      return {ok:false, error:'Conta criada mas login falhou'};
    }catch(e){
      // mock: aceita tudo
      if(password && email){ this.token='mock.'+btoa(email); this.user={id:'u_'+Date.now(), email, name}; return {ok:true, mock:true}; }
      return {ok:false, error:e.message||'Falha no registo'};
    }
  },

  async forgot(email){
    try{
      await this.api('/api/forgot', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email})});
      return {ok:true};
    }catch(e){
      // mock: ok sempre
      return {ok:true, mock:true, token:'reset-'+btoa(email)};
    }
  },

  async reset(token, password){
    try{
      await this.api('/api/reset', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({token,password})});
      return {ok:true};
    }catch(e){
      // mock: ok se token começar por reset-
      if(String(token||'').startsWith('reset-')) return {ok:true, mock:true};
      return {ok:false, error:e.message||'Falha no reset'};
    }
  },

  logout(){ this.token=''; this.user=null; },

  // ------------- mock router (apenas p/ dev local) -------------
  async _mock(url, opts){
    const u = new URL(url, location.origin);
    if(u.pathname==='/api/login'){
      const {email, password} = JSON.parse(opts.body||'{}');
      if(password==='demo') return { token:'mock.'+btoa(email), user:{id:'u_'+Date.now(), email, name:email.split('@')[0]} };
      const err = new Response(JSON.stringify({error:'Credenciais inválidas (mock)'}), {status:401, headers:{'Content-Type':'application/json'}});
      throw err;
    }
    if(u.pathname==='/api/users'){
      return { id:'u_'+Date.now(), email:'mock', name:'mock' };
    }
    if(u.pathname==='/api/forgot'){
      return { ok:true };
    }
    if(u.pathname==='/api/reset'){
      return { ok:true };
    }
    // por defeito
    return { ok:true, mock:true };
  }
};
</script>