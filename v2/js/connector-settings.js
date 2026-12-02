(()=>{
 let section,list,status,urlField,copy,promo,owner=null;
 let hasConnection = false;
 const dismissedOwners = new Set();
 const dismissalKey = id => 'uniplan-connector-promo-dismissed:' + id;
 function updatePromo() {
   if (!promo) return;
   let dismissed = dismissedOwners.has(owner);
   if (owner) {
     try { dismissed ||= localStorage.getItem(dismissalKey(owner)) === '1'; } catch {}
   }
   promo.hidden = !owner || hasConnection || dismissed;
 }
 const button=(label,run)=>{const b=document.createElement('button');b.type='button';b.className='ghost-button';b.textContent=label;b.addEventListener('click',run);return b;};
 async function api(path,method='GET',body){
   if(!authState.isAuthenticated)throw new Error('Sign in to manage your connections.');
   const {data,error}=await supabaseClient.auth.getSession();if(error||!data.session)throw new Error('Sign in again to manage connections.');
   const response=await fetch(path,{method,headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
   const value=await response.json().catch(()=>{throw new Error('The connector is not deployed on this server yet.');});if(!response.ok)throw new Error(value.error_description||'Connection setup is unavailable.');return value;
 }
 async function load(){
   const requestedOwner=owner;status.textContent='Checking connections…';
   try{
     const setup=await fetch('/connector/status').then(async response=>{const value=await response.json().catch(()=>{throw new Error('The connector is not deployed on this server yet.');});if(!response.ok)throw new Error(value.error_description||'Connector setup is incomplete.');return value;});
     if(owner!==requestedOwner)return;urlField.value=setup.url;copy.disabled=false;
     const data=await api('/connector/connections');if(owner!==requestedOwner)return;
     hasConnection = data.connections.length > 0;
     updatePromo();
     list.replaceChildren();status.textContent=data.connections.length?'Your connected AI apps:':'No AI apps connected yet. Follow the setup steps above.';
     data.connections.forEach(connection=>{
       const row=document.createElement('div');row.className='connector-connection';
       const name=document.createElement('strong');name.textContent=connection.client_name;
       const detail=document.createElement('p');detail.textContent=connection.scopes.includes('planner:write')?'Can read and update your planner':'Can read your planner';row.append(name,detail);
       row.append(button('Disconnect',async()=>{try{await api('/connector/connections','POST',{id:connection.id});await load();}catch(error){status.textContent=error.message;}}));list.append(row);
     });
   }catch(error){if(owner===requestedOwner)status.textContent=error.message;}
 }
 function refresh(){if(!section)return;const next=authState.isAuthenticated?authState.userId||authState.profile?.email||null:null;if(next!==owner){owner=next;hasConnection=false;updatePromo();list.replaceChildren();if(owner)load();else status.textContent='Sign in to manage connections.';}}
 document.addEventListener('DOMContentLoaded',()=>{
   section=document.createElement('section');section.className='connector-settings';section.id='connector-settings';
   section.innerHTML = `<h3>Connect ChatGPT or Claude</h3>
     <p>Connect your AI app to look up your UniPlan schedule and add planner items from a chat.</p>
     <details class="completed-section">
       <summary>Why connect? See what you can ask</summary>
       <p>Check your plans and save new items without retyping them into UniPlan. You can allow schedule reads and choose whether to allow changes.</p>
       <ul>
         <li>“What classes, events, and deadlines do I have this week?”</li>
         <li>“Add study group this Friday from 3 to 4 p.m. at the library.”</li>
         <li>“Add this homework, quiz, or final to UniPlan with the class and due date shown here.”</li>
         <li>“Review this weekly schedule with me, then import it into Spring 2027.”</li>
       </ul>
     </details>
     <p>Connector URL</p>`;
   urlField=document.createElement('input');urlField.type='text';urlField.readOnly=true;urlField.className='connector-url';urlField.setAttribute('aria-label','Connector URL');urlField.value=/^https?:$/.test(location.protocol)?location.origin+'/mcp':'';urlField.placeholder='Open your hosted UniPlan site to copy its connector URL';section.append(urlField);
   const selectUrl=()=>{urlField.focus();urlField.select();urlField.setSelectionRange(0,urlField.value.length);};
   urlField.addEventListener('click',selectUrl);
   copy=button('Copy connector URL',async()=>{
     try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(urlField.value);status.textContent='Connector URL copied.';}
     catch{selectUrl();let copied=false;try{copied=document.execCommand('copy');}catch{}status.textContent=copied?'Connector URL copied.':'URL selected. Touch and hold the URL, then choose Copy.';}
   });copy.disabled=!urlField.value;section.append(copy);
   const steps=document.createElement('ol');
   for (const instruction of [
     'In ChatGPT, open Plugins → + → Add custom MCP server if that option is available on your account. The Plugins directory is available on ChatGPT Free.',
     'In Claude, open Customize → Connectors → Add custom connector. Claude Free supports one custom connector.',
     'Paste the connector URL and use OAuth. In ChatGPT, choose Create as a plugin. In Claude, choose Register automatically if asked about the OAuth client.',
     'Sign in to UniPlan, review the permissions, and choose Allow connection.'
   ]) {
     const item = document.createElement('li');
     item.textContent = instruction;
     steps.append(item);
   }
   section.append(steps);
   const links=document.createElement('div');links.className='connector-app-links';for(const [name,url]of [['Open ChatGPT','https://chatgpt.com/plugins'],['Open Claude','https://claude.ai/settings/connectors']]){const a=document.createElement('a');a.textContent=name;a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.className='ghost-button';links.append(a);}section.append(links);
   section.append(button('Refresh connections',()=>load()));status=document.createElement('p');status.setAttribute('role','status');section.append(status);list=document.createElement('div');section.append(list);const dropdown=document.createElement('details');dropdown.className='settings-accordion';const summary=document.createElement('summary');summary.textContent='Connected AI apps';dropdown.append(summary,section);dropdown.id='connected-ai-apps';const customization=document.querySelector('#app-customization');if(customization)customization.after(dropdown);else document.querySelector('#settings-form')?.append(dropdown);refresh();
   promo = document.querySelector('#connector-promo');
   const showSetup = (event) => {
     event.preventDefault();
     setActiveTab('settings');
     dropdown.open = true;
     summary.focus({ preventScroll: true });
     dropdown.scrollIntoView({ block: 'start' });
   };
   document.querySelectorAll('[data-connector-setup]').forEach((control) => {
     control.addEventListener('click', showSetup);
   });
   promo?.querySelector('[data-connector-dismiss]').addEventListener('click', () => {
     if (!owner) return;
     dismissedOwners.add(owner);
     try { localStorage.setItem(dismissalKey(owner), '1'); } catch {}
     updatePromo();
     document.querySelector('#open-settings')?.focus({ preventScroll: true });
   });
   updatePromo();
 });
 window.UniPlanConnector={refresh};
})();
