import { signOut } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';
import { addDoc, collection, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js';
import { auth, db } from '../js/firebase-config.js';
import { authReady } from '../js/auth-state.js';
import { isAuthorizedAdmin } from '../js/admin-auth.js';

const state = { view: 'dashboard', cache: {}, editingCollection: '', media: { imageUrl: '', thumbUrl: '' } };
const MEDIA_CONFIG_KEY = 'bobmanuel_media_upload_config_v1';
const mediaConfig = () => { try { return JSON.parse(localStorage.getItem(MEDIA_CONFIG_KEY) || '{}'); } catch { return {}; } };
function saveMediaConfig(config) { localStorage.setItem(MEDIA_CONFIG_KEY, JSON.stringify(config)); }
async function uploadToCloudinary(file, resourceType = 'image') {
    const config = mediaConfig();
    if (!config.cloudName || !config.uploadPreset) throw new Error('Media hosting is not configured yet. Open Admin → Settings and enter your Cloudinary Cloud Name and Unsigned Upload Preset.');
    if (!file) return '';
    const max = resourceType === 'video' ? 100 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > max) throw new Error(`${resourceType === 'video' ? 'Video' : 'Image'} is too large. Maximum size is ${resourceType === 'video' ? '100 MB' : '15 MB'}.`);
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/upload`;
    const form = new FormData(); form.append('file', file); form.append('upload_preset', config.uploadPreset);
    const response = await fetch(endpoint, { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok || !data.secure_url) throw new Error(data.error?.message || 'Media upload failed.');
    return data.secure_url;
}
function setUploadStatus(message, kind = '') { const el = document.getElementById('uploadStatus'); if (!el) return; el.hidden = !message; el.textContent = message; el.className = `upload-status ${kind}`; }
function configureMediaFields(name) {
    const thumbField = document.getElementById('videoThumbField');
    const file = document.getElementById('contentFile'), help = document.getElementById('mediaHelp');
    thumbField.hidden = name !== 'videos';
    if (name === 'videos') { file.accept = 'video/*'; help.textContent = 'Choose a video from your phone. It will be uploaded automatically.'; }
    else { file.accept = 'image/*'; help.textContent = name === 'projects' ? 'Choose a project image. If left empty, a live website screenshot can be used.' : 'Choose an image from your phone. It will be uploaded automatically.'; }
}
async function renderMediaSettings() {
 const config=mediaConfig(); let site={};
 try{const snap=await getDoc(doc(db,'projects','__site_settings__'));if(snap.exists())site=snap.data()||{};}catch(error){console.warn('Website settings load failed',error);}
 const defaults={heroGreeting:"Hi, I'm BOBMANUEL.",heroTitle:"Full-Stack Developer • Graphic Designer • Video Editor",heroDescription:"I build websites and complete digital solutions for businesses, creators and personal brands — combining full-stack thinking with graphic design and video editing.",projectCount:"13",projectCountLabel:"Live Projects",stat1Value:"Graduate",stat1Label:"Computer Science Graduate, University of Port Harcourt",stat2Value:"3 Creative Areas",stat2Label:"Development, Design, Video",stat3Value:"Based In",stat3Label:"Nigeria",aboutHeading:"Who I Am",aboutParagraph1:"I'm Tamunodiepriye Sogbeye Bobmanuel, a Computer Science graduate of the University of Port Harcourt and a multidisciplinary creator working across full-stack web development, graphic design and video editing.",aboutParagraph2:"I enjoy combining technology and creativity — building responsive interfaces and complete digital workflows, creating visual designs for brands and events, and producing engaging video content including anime edits and VFX work. My practical training and deployed portfolio work support this broader technical direction.",pricing1:"₦80,000",pricing2:"₦150,000",pricing3:"₦250,000+",pricing4:"₦10,000",pricing5:"₦25,000",pricing6:"₦50,000+",pricing7:"₦15,000",pricing8:"₦35,000",pricing9:"₦70,000+",contactEmail:"dbobmanuel29@gmail.com",whatsappNumber:"09112403944",location:"Nigeria"};
 const v=k=>e(site[k]??defaults[k]??'');
 const field=(label,key,type='text',max=500)=>'<label>'+label+'<input id="site_'+key+'" type="'+type+'" maxlength="'+max+'" value="'+v(key)+'"></label>';
 content.innerHTML=`
 <div class="admin-panel"><h2>Website Content Editor</h2><p>Edit the content visitors see on your public portfolio. Changes are saved online in Firestore and appear for everyone after refresh. Projects, designs, videos and social links remain managed in their own sections.</p>
 <form id="websiteContentForm"><h3>Hero section</h3><div class="settings-grid">${field('Greeting','heroGreeting')}${field('Professional title','heroTitle')}${field('Hero description','heroDescription')}${field('Live projects number','projectCount','number',5)}${field('Project count suffix','projectCountLabel')}</div>
 <h3>Hero statistics</h3><div class="settings-grid">${field('Stat 1 value','stat1Value')}${field('Stat 1 description','stat1Label')}${field('Stat 2 value','stat2Value')}${field('Stat 2 description','stat2Label')}${field('Stat 3 value','stat3Value')}${field('Stat 3 description','stat3Label')}</div>
 <h3>About section</h3><div class="settings-grid">${field('About heading','aboutHeading')}<label>About paragraph 1<textarea id="site_aboutParagraph1" maxlength="1500" rows="4">${v('aboutParagraph1')}</textarea></label><label>About paragraph 2<textarea id="site_aboutParagraph2" maxlength="1500" rows="4">${v('aboutParagraph2')}</textarea></label></div>
 <h3>Service prices</h3><p class="field-help">Prices also update the package choices in the inquiry form.</p><div class="settings-grid">${field('Web — Starter','pricing1')}${field('Web — Professional','pricing2')}${field('Web — Premium','pricing3')}${field('Design — Basic','pricing4')}${field('Design — Business','pricing5')}${field('Design — Brand Package','pricing6')}${field('Video — Basic','pricing7')}${field('Video — Professional','pricing8')}${field('Video — Premium','pricing9')}</div>
 <h3>Contact details</h3><div class="settings-grid">${field('Public email','contactEmail','email',254)}${field('Phone / WhatsApp number','whatsappNumber','text',30)}${field('Location','location')}</div>
 <button class="action" id="saveWebsiteContent" type="submit">Save Website Changes</button><p class="upload-status" id="websiteSaveStatus" hidden aria-live="polite"></p></form></div>
 <div class="admin-panel"><h2>Media Hosting</h2><p>Upload images and videos directly from your phone without Firebase Storage. Cloudinary unsigned uploads are used; your API secret is never stored in the browser.</p><div class="settings-grid"><label>Cloudinary Cloud Name<input id="cloudName" value="${e(config.cloudName||'')}" placeholder="e.g. my-cloud"></label><label>Unsigned Upload Preset<input id="uploadPreset" value="${e(config.uploadPreset||'')}" placeholder="e.g. portfolio_uploads"></label></div><button class="action" id="saveMediaConfig">Save Media Settings</button><p class="field-help">Create an unsigned Cloudinary upload preset, then enter these two values here.</p></div>
 <div class="admin-panel"><h2>Portfolio Tools</h2><button class="action" id="seedPortfolio">Seed verified portfolio projects</button><button class="action" id="testEmailNotifications" style="margin-top:10px">Send me a test notification</button></div>`;
 document.getElementById('websiteContentForm').addEventListener('submit',async event=>{
  event.preventDefault();const button=document.getElementById('saveWebsiteContent'),status=document.getElementById('websiteSaveStatus');
  const payload={};for(const key of Object.keys(defaults)){const input=document.getElementById('site_'+key);payload[key]=input?input.value.trim():defaults[key];}
  const count=Number(payload.projectCount);if(!Number.isInteger(count)||count<0||count>9999)return alert('Live projects number must be a whole number between 0 and 9999.');
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(payload.contactEmail))return alert('Enter a valid public email address.');
  button.disabled=true;button.textContent='Saving…';status.hidden=false;status.className='upload-status loading';status.textContent='Saving website content…';
  try{const ref=doc(db,'projects','__site_settings__'),existing=await getDoc(ref);await setDoc(ref,{...payload,id:'__site_settings__',isSiteSettings:true,createdAt:existing.exists()?(existing.data().createdAt||serverTimestamp()):serverTimestamp(),updatedAt:serverTimestamp()},{merge:true});status.className='upload-status success';status.textContent='Website content saved. Refresh the public website to see changes.';}
  catch(error){console.error('Website content save failed',error);status.className='upload-status error';status.textContent=error.message||'Could not save website content.';}
  finally{button.disabled=false;button.textContent='Save Website Changes';}
 });
 document.getElementById('saveMediaConfig').onclick=()=>{saveMediaConfig({cloudName:document.getElementById('cloudName').value.trim(),uploadPreset:document.getElementById('uploadPreset').value.trim()});alert('Media hosting settings saved on this device.');};
 document.getElementById('seedPortfolio').onclick=seedPortfolio;document.getElementById('testEmailNotifications').onclick=testEmailNotifications;
}
const content = document.getElementById('adminContent');
const loading = document.getElementById('adminLoading');
const shell = document.getElementById('adminShell');

boot().catch(error => deny(error?.message || 'Administrator dashboard failed to initialize.'));
async function boot() {
    try {
        const result = await Promise.race([
            authReady,
            new Promise((_, reject) => window.setTimeout(() => reject(new Error('Firebase sign-in check timed out. Refresh the page and try again.')), 12000))
        ]);
        const { user } = result;
        if (!user) return denyAndRedirect('Please sign in before accessing the administrator dashboard.', '../login.html');

        // Verify admin access directly here. Shared auth readiness no longer
        // waits for this Firestore request, so the admin page must check it itself.
        const isAdmin = await Promise.race([
            isAuthorizedAdmin(user),
            new Promise((_, reject) => window.setTimeout(() => reject(new Error('Could not verify administrator access. Check your connection and try again.')), 10000))
        ]);
        if (!isAdmin) return denyAndRedirect('Access denied: this account is not an active administrator.', '../index.html');

        loading.classList.add('is-hidden');
        shell.hidden = false;
        bindNavigation();
        await showView('dashboard');
        if (window.lucide) lucide.createIcons();
    } catch (error) {
        deny(error?.message || 'Administrator dashboard failed to initialize. Refresh and try again.');
        console.error('[Admin boot] Failed:', error);
    }
}
function deny(message) { loading.classList.remove('is-hidden'); loading.textContent = message; loading.style.color = '#b91c1c'; }
function denyAndRedirect(message, target) {
    deny(message);
    window.setTimeout(() => location.replace(target), 1600);
}
function bindNavigation() {
    document.getElementById('adminNav').addEventListener('click', event => { const button = event.target.closest('[data-view]'); if (button) safelyShowView(button.dataset.view); });
    document.getElementById('adminLogout').onclick = async () => { await signOut(auth); location.replace('../index.html'); };
    document.getElementById('adminMenu').onclick = () => document.querySelector('.admin-sidebar').classList.toggle('open');
    document.getElementById('contentForm').addEventListener('submit', saveContent);
    document.getElementById('inquiryDialogClose')?.addEventListener('click', () => document.getElementById('inquiryDialog')?.close());
}
async function showView(view) {
    state.view = view; document.getElementById('viewTitle').textContent = title(view);
    document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
    document.querySelector('.admin-sidebar').classList.remove('open');
    content.innerHTML = '<p class="empty">Loading...</p>';
    if (view === 'dashboard') return renderDashboard();
    if (view === 'users') return renderUsers();
    if (view === 'inquiries') return renderClientInquiries();
    if (['projects','designs','videos'].includes(view)) return renderContent(view);
    if (view === 'links') return renderSocialLinks();
    return renderMediaSettings();
}
async function loadAuthUsers() {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator authentication token is unavailable.');

    const response = await fetch('/.netlify/functions/auth-users', {
        headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || 'Unable to load Firebase Authentication users.');
    }

    return result;
}

async function renderDashboard() {
    let authResult;
    try {
        authResult = await loadAuthUsers();
    } catch (error) {
        console.error('Firebase Authentication users could not be loaded:', error);
        content.innerHTML = '<div class="admin-panel"><p class="empty">Unable to load Firebase Authentication users.</p></div>';
        return;
    }
    const contentCounts = await Promise.all(['projects', 'designs', 'videos'].map(name => getCountFromServer(collection(db, name)).then(result => result.data().count)));
    let inquiryCount = 0;
    let newInquiryCount = 0;
    try {
        const inquiryResult = await loadClientInquiries();
        inquiryCount = inquiryResult.count;
        newInquiryCount = inquiryResult.newCount;
    } catch (error) {
        console.warn('Client inquiry metrics could not be loaded:', error?.message || error);
    }
    const recent = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(5)));
    const recentRows = recent.docs.map(item => ({ id: item.id, ...item.data() }));

    content.innerHTML = `<div class="metric-grid">${metric('Users', authResult.count)}${metric('Projects', contentCounts[0])}${metric('Designs', contentCounts[1])}${metric('Videos', contentCounts[2])}${metric('Client Inquiries', inquiryCount)}${metric('New Inquiries', newInquiryCount)}</div><div class="admin-panel"><h2>Recent users</h2>${recentRows.length ? `<table><thead><tr><th>Name</th><th>Email</th><th>Provider</th><th>Created</th></tr></thead><tbody>${recentRows.map(user => `<tr><td>${e(user.displayName)}</td><td>${e(user.email)}</td><td>${e(user.provider)}</td><td>${date(user.createdAt)}</td></tr>`).join('')}</tbody></table><p class="field-help">Recent users above are Firestore profile documents. The Users metric is the total Firebase Authentication account count.</p>` : '<p class="empty">No completed profiles yet.</p>'}</div>`;
}

async function renderUsers() {
    try {
        const result = await loadAuthUsers();
        state.cache.users = (result.users || []).map(user => ({
            id: user.uid,
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            phoneNumber: '',
            provider: user.provider,
            createdAt: user.createdAt ? new Date(user.createdAt) : null,
            lastLogin: user.lastLogin ? new Date(user.lastLogin) : null,
            disabled: user.disabled
        }));

        content.innerHTML = `<div class="admin-panel"><div class="admin-toolbar"><input id="tableSearch" placeholder="Search users"><select id="providerFilter"><option value="">All providers</option><option value="google.com">Google</option><option value="password">Email/Password</option></select><select id="userSort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name</option></select></div><p class="field-help">Registered Firebase accounts: <strong>${Number(result.count) || 0}</strong></p><div id="tableHost"></div></div>`;
        const paint = () => {
            let rows = state.cache.users.filter(user => `${user.displayName} ${user.email} ${user.phoneNumber}`.toLowerCase().includes(document.getElementById('tableSearch').value.toLowerCase()) && (!document.getElementById('providerFilter').value || user.provider === document.getElementById('providerFilter').value));
            const sort = document.getElementById('userSort').value;
            rows = [...rows].sort((a, b) => sort === 'name' ? String(a.displayName).localeCompare(String(b.displayName)) : (sort === 'oldest' ? timestamp(a.createdAt) - timestamp(b.createdAt) : timestamp(b.createdAt) - timestamp(a.createdAt)));
            renderUserTable(rows);
        };
        document.getElementById('tableSearch').oninput = paint;
        document.getElementById('providerFilter').onchange = paint;
        document.getElementById('userSort').onchange = paint;
        paint();
    } catch (error) {
        console.error('Firebase Authentication users could not be loaded:', error);
        content.innerHTML = '<div class="admin-panel"><p class="empty">Unable to load Firebase Authentication users.</p></div>';
    }
}
function renderUserTable(users) { document.getElementById('tableHost').innerHTML = users.length ? `<table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Provider</th><th>Created</th><th>Last Login</th></tr></thead><tbody>${users.map(user=>`<tr><td>${e(user.displayName)}</td><td>${e(user.email)}</td><td>${e(user.phoneNumber)}</td><td>${e(user.provider)}</td><td>${date(user.createdAt)}</td><td>${date(user.lastLogin)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">No users found.</p>'; }
async function loadClientInquiries() {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator authentication token is unavailable.');
    const response = await fetch('/.netlify/functions/client-inquiries', { headers: { Authorization: `Bearer ${token}` } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Unable to load client inquiries.');
    return result;
}

async function updateClientInquiry(id, status) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator authentication token is unavailable.');
    const response = await fetch('/.netlify/functions/client-inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not update the inquiry status.');
    return result;
}

async function deleteClientInquiry(id) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator authentication token is unavailable.');
    const response = await fetch('/.netlify/functions/client-inquiries', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not delete the inquiry.');
    return result;
}

async function renderClientInquiries() {
    try {
        const result = await loadClientInquiries();
        state.cache.client_inquiries = Array.isArray(result.inquiries) ? result.inquiries : [];
        content.innerHTML = `<div class="admin-panel"><div class="admin-toolbar"><input id="inquirySearch" placeholder="Search clients, email, service..." aria-label="Search client inquiries"><select id="inquiryServiceFilter" aria-label="Filter by service"><option value="">All services</option><option>Web Development</option><option>Graphic Design</option><option>Video Editing</option><option>Multiple Services</option><option>Other</option></select><select id="inquiryStatusFilter" aria-label="Filter by status"><option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="in-progress">In Progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select><select id="inquirySort" aria-label="Sort inquiries"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div><p class="field-help">Client inquiries: <strong>${state.cache.client_inquiries.length}</strong></p><div id="inquiryTableHost"></div></div>`;
        const paint = () => {
            const term = document.getElementById('inquirySearch').value.toLowerCase().trim();
            const service = document.getElementById('inquiryServiceFilter').value;
            const status = document.getElementById('inquiryStatusFilter').value;
            const sort = document.getElementById('inquirySort').value;
            let rows = state.cache.client_inquiries.filter(item => {
                const haystack = `${item.fullName} ${item.email} ${item.phone} ${item.service} ${item.package} ${item.budget}`.toLowerCase();
                return (!term || haystack.includes(term)) && (!service || item.service === service) && (!status || item.status === status);
            });
            rows.sort((a,b) => (timestamp(b.createdAt) - timestamp(a.createdAt)) * (sort === 'oldest' ? -1 : 1));
            document.getElementById('inquiryTableHost').innerHTML = rows.length ? `<table><thead><tr><th>Client</th><th>Email</th><th>Phone</th><th>Service</th><th>Package</th><th>Budget</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>${rows.map(item => `<tr><td><strong>${e(item.fullName)}</strong></td><td>${e(item.email)}</td><td>${e(item.phone)}</td><td>${e(item.service)}</td><td>${e(item.package)}</td><td>${e(item.budget)}</td><td><select data-inquiry-status="${e(item.id)}" aria-label="Change status for ${e(item.fullName)}"><option value="new" ${item.status==='new'?'selected':''}>New</option><option value="contacted" ${item.status==='contacted'?'selected':''}>Contacted</option><option value="in-progress" ${item.status==='in-progress'?'selected':''}>In Progress</option><option value="completed" ${item.status==='completed'?'selected':''}>Completed</option><option value="cancelled" ${item.status==='cancelled'?'selected':''}>Cancelled</option></select></td><td>${date(item.createdAt)}</td><td class="row-actions"><button type="button" data-inquiry-view="${e(item.id)}">View</button><button type="button" data-inquiry-delete="${e(item.id)}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">No client inquiries match the current filters.</p>';
        };
        ['inquirySearch','inquiryServiceFilter','inquiryStatusFilter','inquirySort'].forEach(id => { document.getElementById(id).addEventListener('input', paint); document.getElementById(id).addEventListener('change', paint); });
        content.onclick = async event => {
            const viewId = event.target.dataset.inquiryView;
            const deleteId = event.target.dataset.inquiryDelete;
            if (viewId) openInquiryDialog(state.cache.client_inquiries.find(item => item.id === viewId));
            if (deleteId && confirm('Delete this client inquiry?')) {
                try { await deleteDoc(doc(db, 'client_inquiries', deleteId)); await safelyShowView('inquiries'); } catch (error) { console.error('Inquiry delete failed:', error); alert('Could not delete the inquiry.'); }
            }
        };
        content.onchange = async event => {
            const id = event.target.dataset.inquiryStatus;
            if (!id) return;
            try {
                await updateClientInquiry(id, event.target.value);
                const row = state.cache.client_inquiries.find(item => item.id === id);
                if (row) { row.status = event.target.value; row.updatedAt = new Date(); }
            } catch (error) { console.error('Inquiry status update failed:', error); alert('Could not update the inquiry status.'); await safelyShowView('inquiries'); }
        };
        paint();
    } catch (error) {
        console.error('Client inquiries could not be loaded:', error);
        content.innerHTML = '<div class="admin-panel"><p class="empty">Client inquiries could not be loaded. Confirm the active administrator document and Firestore rules.</p></div>';
    }
}

function openInquiryDialog(item) {
    if (!item) return;
    const dialog = document.getElementById('inquiryDialog');
    const body = document.getElementById('inquiryDialogBody');
    const rows = [['Client',item.fullName],['Email',item.email],['Phone / WhatsApp',item.phone],['Service',item.service],['Package',item.package],['Budget',item.budget],['Deadline',item.deadline],['Reference',item.referenceUrl || '—'],['Description',item.description],['Additional notes',item.notes || '—'],['Status',item.status],['Submitted',date(item.createdAt)],['Updated',date(item.updatedAt)]];
    body.innerHTML = `<div class="inquiry-detail-grid">${rows.map(([label,value]) => `<div class="inquiry-detail"><span>${e(label)}</span><strong>${e(value)}</strong></div>`).join('')}</div>`;
    dialog.showModal();
}

async function renderContent(name){
 const snapshot=await getDocs(query(collection(db,name),orderBy('createdAt','desc'),limit(200)));
 const remote=snapshot.docs.map(item=>({id:item.id,...item.data()})).filter(item=>item.id!=='__site_settings__');
 const hiddenIds=new Set(remote.filter(item=>item.hidden===true).map(item=>item.id));
 const staticItems=name==='projects'?(Array.isArray(PROJECTS_DATA)?PROJECTS_DATA:[]):name==='designs'?(Array.isArray(DESIGNS_DATA)?DESIGNS_DATA:[]):[];
 const visibleRemote=remote.filter(item=>item.hidden!==true);
 const remoteIds=new Set(visibleRemote.map(item=>item.id));
 const local=staticItems.filter(item=>!hiddenIds.has(item.id)&&!remoteIds.has(item.id)).map(item=>({...item,source:'Built-in'}));
 state.cache[name]=[...visibleRemote.map(item=>({...item,source:'Firestore'})),...local];
 const importButton=name==='videos'&&!state.cache[name].length?'<button class="action" id="importExistingVideos">Import existing videos</button>':'';
 content.innerHTML=`<div class="admin-panel"><div class="admin-toolbar"><input id="tableSearch" placeholder="Search ${name}"><div><button id="addContent">Add ${title(name).replace(/s$/,'')}</button> ${importButton}</div></div><div id="tableHost"></div></div>`;
  const paint=()=>{const term=document.getElementById('tableSearch').value.toLowerCase();const rows=state.cache[name].filter(item=>String(item.title||'').concat(' ',item.description||' ',' ',item.category||' ').toLowerCase().includes(term));const emptyMessage=name==='videos'?'No videos in Firestore yet. Import the existing website videos to manage them here.':'No content in Firestore. Public static fallback remains active.';document.getElementById('tableHost').innerHTML=rows.length?'<table><thead><tr><th>Title</th><th>Category</th><th>Description</th><th>Featured</th><th>Source</th><th>Actions</th></tr></thead><tbody>'+rows.map(item=>'<tr><td>'+e(item.title)+'</td><td>'+e(item.category)+'</td><td>'+e(item.description)+'</td><td>'+(item.featured?'Yes':'No')+'</td><td>'+e(item.source||'Firestore')+'</td><td class="row-actions"><button data-edit="'+item.id+'">Edit</button><button data-delete="'+item.id+'">Delete</button></td></tr>').join('')+'</tbody></table>':'<p class="empty">'+emptyMessage+'</p>';};
 document.getElementById('tableSearch').oninput=paint;
 document.getElementById('addContent').onclick=()=>openEditor(name);
 const importBtn=document.getElementById('importExistingVideos');
 if(importBtn) importBtn.onclick=async()=>{
   if(!confirm('Import the four existing video cards into Firestore so you can edit each one here? This will not delete the public static fallback.')) return;
   importBtn.disabled=true; importBtn.textContent='Importing…';
   const items=[
    {id:'v-tiktok-edits',title:'TikTok Creative Edits',description:'Anime edits, VFX transitions and creative short-form content on TikTok.',category:'Anime Edits',categoryLabel:'Anime Edits',technologies:['After Effects','CapCut'],image:'',thumbnail:'',imageUrl:'',thumbnailUrl:'',url:'https://www.tiktok.com/@scottclutch',liveUrl:'https://www.tiktok.com/@scottclutch',videoUrl:'https://www.tiktok.com/@scottclutch',platform:'TikTok',featured:true,notifyUsers:false},
    {id:'v-youtube-edits',title:'YouTube Video Edits',description:'Longer-form anime edits, motion graphics and visual storytelling on YouTube.',category:'Anime Edits',categoryLabel:'Anime Edits',technologies:['After Effects','Premiere Pro'],image:'',thumbnail:'',imageUrl:'',thumbnailUrl:'',url:'https://youtube.com/@scottedits-f2g',liveUrl:'https://youtube.com/@scottedits-f2g',videoUrl:'https://youtube.com/@scottedits-f2g',platform:'YouTube',featured:true,notifyUsers:false},
    {id:'v-vfx-work',title:'VFX & Motion Work',description:'Visual effects compositing and motion-based editing showcased on Instagram.',category:'VFX',categoryLabel:'VFX',technologies:['After Effects'],image:'',thumbnail:'',imageUrl:'',thumbnailUrl:'',url:'',liveUrl:'',videoUrl:'',platform:'Instagram',featured:true,notifyUsers:false},
    {id:'v-motion-transitions',title:'Motion Transitions',description:'Transition-heavy edits with rhythm-based cuts and fluid motion design.',category:'Motion Editing',categoryLabel:'Motion Editing',technologies:['After Effects','CapCut'],image:'',thumbnail:'',imageUrl:'',thumbnail:'',thumbnailUrl:'',url:'https://www.tiktok.com/@itsglitchronin.vfx',liveUrl:'https://www.tiktok.com/@itsglitchronin.vfx',videoUrl:'https://www.tiktok.com/@itsglitchronin.vfx',platform:'TikTok',featured:false,notifyUsers:false}
   ];
   try{
     for(const item of items){const {id,...data}=item; await setDoc(doc(db,'videos',id),{...data,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});}
     alert('Imported four video entries. Edit each entry to confirm its correct destination and save your changes.');
     return safelyShowView('videos');
   }catch(error){console.error('Video import failed',error);alert('Import failed. No Firestore rules changes should be needed for an active admin. Please check the browser console if it repeats.');importBtn.disabled=false;importBtn.textContent='Import existing videos';}
 };
 content.onclick=event=>handleContentAction(event,name);
 paint();
}
async function handleContentAction(event,name){
 const edit=event.target.dataset.edit,remove=event.target.dataset.delete;
 if(edit){openEditor(name,state.cache[name].find(item=>item.id===edit));return;}
 if(!remove||!confirm('Hide this item from the public portfolio? It will remain recoverable in Firestore.'))return;
 try{
   const item=state.cache[name].find(entry=>entry.id===remove)||{};
   await setDoc(doc(db,name,remove),{id:remove,title:item.title||'',hidden:true,updatedAt:serverTimestamp(),createdAt:item.createdAt||serverTimestamp()},{merge:true});
   await safelyShowView(name);
 }catch(error){console.error('Delete failed',error);alert('Could not hide this item. Check the browser console and your existing admin permissions.');}
}
function openEditor(name,item={}){state.editingCollection=name;document.getElementById('contentId').value=item.id||'';document.getElementById('contentTitle').value=item.title||'';document.getElementById('contentDescription').value=item.description||'';document.getElementById('contentCategory').value=item.categoryLabel||item.category||'';document.getElementById('contentImage').value=item.thumbnail||item.image||item.imageUrl||item.thumbnailUrl||'';document.getElementById('contentUrl').value=item.liveUrl||item.url||item.videoUrl||'';document.getElementById('contentTech').value=Array.isArray(item.technologies)?item.technologies.join(', '):'';document.getElementById('contentFeatured').checked=!!item.featured;state.media={imageUrl:item.thumbnail||item.image||item.imageUrl||item.thumbnailUrl||'',thumbUrl:item.thumbnailUrl||item.thumbnail||''};document.getElementById('contentFile').value='';document.getElementById('contentThumbFile').value='';setUploadStatus('');configureMediaFields(name);document.getElementById('dialogTitle').textContent=`${item.id?'Edit':'Add'} ${title(name).replace(/s$/,'')}`;document.getElementById('contentDialog').showModal();}
function projectScreenshotUrl(url){return safeUrl(url)?`https://s.wordpress.com/mshots/v1/${encodeURIComponent(url)}?w=1400`:'';}
async function saveContent(event){
    event.preventDefault();
    if(event.submitter?.value==='cancel'){document.getElementById('contentDialog').close();return;}
    const name=state.editingCollection,id=document.getElementById('contentId').value;
    let image=document.getElementById('contentImage').value.trim(),url=document.getElementById('contentUrl').value.trim();
    const file=document.getElementById('contentFile').files[0],thumbFile=document.getElementById('contentThumbFile').files[0];
    if((image&&!safeUrl(image))||(url&&!safeUrl(url)))return alert('URLs must use HTTP or HTTPS.');
    const titleValue=document.getElementById('contentTitle').value.trim().slice(0,120),description=document.getElementById('contentDescription').value.trim().slice(0,2000),category=document.getElementById('contentCategory').value.trim().slice(0,80);
    if(!titleValue||!description||!category)return alert('Title, description, and category are required.');
    const saveButton=event.submitter; saveButton.disabled=true; setUploadStatus('Preparing upload…','loading');
    try {
        if(file){ setUploadStatus(`Uploading ${name==='videos'?'video':'image'}…`,'loading'); image=await uploadToCloudinary(file,name==='videos'?'video':'image'); }
        if(thumbFile){ setUploadStatus('Uploading video thumbnail…','loading'); state.media.thumbUrl=await uploadToCloudinary(thumbFile,'image'); }
        const thumbnail=image||state.media.imageUrl||(name==='projects'?projectScreenshotUrl(url):'');
        const videoThumbnail=name==='videos'?(state.media.thumbUrl||thumbnail):'';
        const data={title:titleValue,description,category,categoryLabel:category,image:thumbnail,thumbnail:thumbnail,imageUrl:thumbnail,thumbnailUrl:videoThumbnail||thumbnail,url,liveUrl:url,videoUrl:url,technologies:document.getElementById('contentTech').value.split(',').map(value=>value.trim()).filter(Boolean).slice(0,20),featured:document.getElementById('contentFeatured').checked,notifyUsers:true,updatedAt:serverTimestamp()};
        let savedId = id;
        if(id) await updateDoc(doc(db,name,id),data); else { const created = await addDoc(collection(db,name),{...data,createdAt:serverTimestamp()}); savedId = created.id; }
        try {
            const token = await auth.currentUser?.getIdToken();
            if (!token) throw new Error('Admin authentication token is unavailable.');
            const response = await fetch('/.netlify/functions/notify-users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ collection: name, id: savedId, data: { ...data, title: titleValue, description, category }, action: id ? 'updated' : 'created' })
            });
            if (!response.ok) { const result = await response.json().catch(() => ({})); throw new Error(result.error || 'Notification request failed.'); }
            const result = await response.json();
            if (result.sent > 0) setUploadStatus(`Saved successfully. Notification sent to ${result.sent} user${result.sent === 1 ? '' : 's'}.`,'success');
            else setUploadStatus('Saved successfully. No subscribed users were available for notification.','success');
        } catch(notificationError) {
            console.error('Notification failed after content save:', notificationError);
            setUploadStatus('Saved successfully, but the email notification could not be sent. Check Netlify Functions configuration.','error');
        }
        document.getElementById('contentDialog').close(); await showView(name);
    } catch(error){ console.error('Content save/upload failed',error); setUploadStatus(error.message||'Upload failed.','error'); alert(error.message||'Save failed.'); } finally { saveButton.disabled=false; }
}


async function renderSocialLinks() {
    try {
        const snapshot = await getDocs(collection(db, 'social_links'));
        state.cache.social_links = snapshot.docs
            .map(item => ({ id: item.id, ...item.data() }))
            .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

        content.innerHTML = [
            '<div class="admin-panel"><h2>Public links</h2>',
            '<p>Add or update the links visitors see on your public links page. Give each one a clear name and group, such as Website, Anime, Edits, Business or Social. You can keep as many links as you need.</p>',
            '<form id="socialLinkForm" class="social-link-form">',
            '<input type="hidden" id="socialLinkId">',
            '<div class="settings-grid">',
            '<label>Link name<input id="socialLinkName" maxlength="100" required placeholder="e.g. TikTok — Anime Edits"></label>',
            '<label>Category / group<input id="socialLinkCategory" maxlength="60" required placeholder="e.g. Anime, Edits, Website"></label>',
            '<label>Platform<select id="socialLinkPlatform"><option value="website">Website / Portfolio</option><option value="tiktok">TikTok</option><option value="instagram">Instagram</option><option value="whatsapp">WhatsApp</option><option value="youtube">YouTube</option><option value="other">Other</option></select></label>',
            '<label>Link URL<input id="socialLinkUrl" type="url" maxlength="1000" required placeholder="https://..."><small class="field-help">For WhatsApp, you can use a link such as https://wa.me/2348012345678.</small></label>',
            '<label>Short description<input id="socialLinkDescription" maxlength="180" placeholder="What visitors will find here"></label>',
            '<label>Display order<input id="socialLinkOrder" type="number" min="0" max="9999" step="1" value="10" required></label>',
            '</div><label class="check"><input id="socialLinkEnabled" type="checkbox" checked> Show this link publicly</label>',
            '<div class="social-link-form-actions"><button class="action" id="socialLinkSave" type="submit">Add link</button><button type="button" id="socialLinkReset">Clear form</button></div>',
            '</form></div>',
            '<div class="admin-panel"><div class="admin-toolbar"><h2>Saved links</h2>',
            (state.cache.social_links.length ? '' : '<button class="action" id="importCurrentLinks">Import current links</button>'),
            '</div><p class="field-help">Links are saved in Firestore and update the public links page without editing HTML. Disabled links stay saved here but are hidden from visitors.</p>',
            '<div id="socialLinksTable"></div></div>'
        ].join('');

        const form = document.getElementById('socialLinkForm');
        const resetForm = () => {
            form.reset();
            document.getElementById('socialLinkId').value = '';
            document.getElementById('socialLinkCategory').value = 'Social';
            document.getElementById('socialLinkPlatform').value = 'website';
            document.getElementById('socialLinkOrder').value = String((state.cache.social_links.length + 1) * 10);
            document.getElementById('socialLinkEnabled').checked = true;
            document.getElementById('socialLinkSave').textContent = 'Add link';
        };
        const paint = () => {
            const rows = state.cache.social_links;
            document.getElementById('socialLinksTable').innerHTML = rows.length
                ? '<table><thead><tr><th>Name</th><th>Group</th><th>Platform</th><th>URL</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
                    rows.map(item => '<tr><td><strong>' + e(item.title) + '</strong><br><small>' + e(item.description || '') + '</small></td><td>' + e(item.category || 'Social') + '</td><td>' + e(item.platform || 'other') + '</td><td><a href="' + e(item.url) + '" target="_blank" rel="noopener noreferrer">Open link</a></td><td>' + (Number(item.order) || 0) + '</td><td>' + (item.enabled === false ? 'Hidden' : 'Visible') + '</td><td class="row-actions"><button type="button" data-link-edit="' + e(item.id) + '">Edit</button><button type="button" data-link-delete="' + e(item.id) + '">Delete</button></td></tr>').join('') +
                    '</tbody></table>'
                : '<p class="empty">No custom links yet. Import the current YouTube, Instagram and portfolio links to start, or add a new link above.</p>';
        };
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const id = document.getElementById('socialLinkId').value;
            const url = document.getElementById('socialLinkUrl').value.trim();
            if (!safeUrl(url)) return alert('Please enter a valid HTTP or HTTPS link.');
            const payload = {
                title: document.getElementById('socialLinkName').value.trim().slice(0, 100),
                category: document.getElementById('socialLinkCategory').value.trim().slice(0, 60),
                platform: document.getElementById('socialLinkPlatform').value,
                url,
                description: document.getElementById('socialLinkDescription').value.trim().slice(0, 180),
                order: Math.max(0, Math.min(9999, Number(document.getElementById('socialLinkOrder').value) || 0)),
                enabled: document.getElementById('socialLinkEnabled').checked,
                updatedAt: serverTimestamp()
            };
            if (!payload.title || !payload.category) return alert('Please enter a link name and category.');
            const saveButton = document.getElementById('socialLinkSave');
            saveButton.disabled = true;
            saveButton.textContent = 'Saving…';
            try {
                if (id) {
                    await updateDoc(doc(db, 'social_links', id), payload);
                } else {
                    await addDoc(collection(db, 'social_links'), { ...payload, createdAt: serverTimestamp() });
                }
                await renderSocialLinks();
            } catch (error) {
                console.error('Social link save failed:', error);
                alert('Could not save this link. Confirm the Firestore rules have been deployed and your admin access is active.');
                saveButton.disabled = false;
                saveButton.textContent = id ? 'Save changes' : 'Add link';
            }
        });
        document.getElementById('socialLinkReset').onclick = resetForm;
        content.onclick = async event => {
            const editId = event.target.closest('[data-link-edit]')?.dataset.linkEdit;
            const deleteId = event.target.closest('[data-link-delete]')?.dataset.linkDelete;
            if (editId) {
                const item = state.cache.social_links.find(link => link.id === editId);
                if (!item) return;
                document.getElementById('socialLinkId').value = item.id;
                document.getElementById('socialLinkName').value = item.title || '';
                document.getElementById('socialLinkCategory').value = item.category || 'Social';
                document.getElementById('socialLinkPlatform').value = item.platform || 'other';
                document.getElementById('socialLinkUrl').value = item.url || '';
                document.getElementById('socialLinkDescription').value = item.description || '';
                document.getElementById('socialLinkOrder').value = String(Number(item.order) || 0);
                document.getElementById('socialLinkEnabled').checked = item.enabled !== false;
                document.getElementById('socialLinkSave').textContent = 'Save changes';
                form.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            if (deleteId && confirm('Delete this link permanently?')) {
                try {
                    await deleteDoc(doc(db, 'social_links', deleteId));
                    await renderSocialLinks();
                } catch (error) {
                    console.error('Social link delete failed:', error);
                    alert('Could not delete this link. Confirm Firestore rules and admin access.');
                }
            }
            if (event.target.closest('#importCurrentLinks')) {
                const button = document.getElementById('importCurrentLinks');
                button.disabled = true;
                try {
                    const defaults = [
                        { title: 'YouTube', category: 'Anime', platform: 'youtube', url: 'https://youtube.com/@scottedits-f2g', description: 'Watch my anime edits and videos', order: 10, enabled: true },
                        { title: 'Instagram', category: 'Edits', platform: 'instagram', url: 'https://instagram.com/scott_vfx', description: 'Follow my creator work and updates', order: 20, enabled: true },
                        { title: 'Website / Portfolio', category: 'Website', platform: 'website', url: 'https://bobmanuel.name.ng', description: 'View my projects, services and work', order: 30, enabled: true }
                    ];
                    for (const item of defaults) await addDoc(collection(db, 'social_links'), { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
                    await renderSocialLinks();
                } catch (error) {
                    console.error('Current link import failed:', error);
                    alert('Could not import links. Confirm Firestore rules and admin access.');
                    button.disabled = false;
                }
            }
        };
        paint();
    } catch (error) {
        console.error('Social links could not be loaded:', error);
        content.innerHTML = '<div class="admin-panel"><h2>Public links</h2><p class="empty">Could not load links. Deploy the updated Firestore rules and confirm your administrator account is active, then try again.</p></div>';
    }
}

async function testEmailNotifications(){const button=document.getElementById('testEmailNotifications');if(!button)return;button.disabled=true;button.textContent='Sending test…';try{const token=await auth.currentUser?.getIdToken();if(!token)throw new Error('Admin authentication token is unavailable.');const response=await fetch('../.netlify/functions/test-notification',{method:'POST',headers:{Authorization:`Bearer ${token}`}});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Test email failed.');alert(`Test email sent to ${result.to}. Check that inbox (and Spam/Promotions if necessary).`);}catch(error){console.error('Test email failed',error);alert(error.message||'Test email failed. Check Netlify Function logs and Resend.');}finally{button.disabled=false;button.textContent='Send me a test notification';}}

function metric(label,value){return `<div class="metric"><span>${e(label)}</span><strong>${Number(value)||0}</strong></div>`}function title(value){return String(value).replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}function date(value){const d=value?.toDate?.()||value;if(!d)return '—';const parsed=d instanceof Date?d:new Date(d);return Number.isNaN(parsed.getTime())?'—':parsed.toLocaleDateString()}function e(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]))}function safeUrl(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)}catch{return false}}
function timestamp(value){if(value?.toMillis)return value.toMillis();const d=value instanceof Date?value:new Date(value);return Number.isNaN(d.getTime())?0:d.getTime()}
async function safelyShowView(view){try{await showView(view)}catch(error){console.error('Admin view failed',error);content.innerHTML='<div class="admin-panel"><p class="empty">This view could not be loaded. Confirm Firestore rules and the administrator claim.</p></div>';}}
async function seedPortfolio(){const projects=[
['pixelforge-studio','PixelForge Studio','Premium creative agency website combining front-end development, graphic design services and a polished business presentation.','web','https://keen-souffle-598926.netlify.app/',['HTML5','CSS3','JavaScript','Responsive Design'],'https://s.wordpress.com/mshots/v1/https%3A%2F%2Fkeen-souffle-598926.netlify.app%2F?w=1200'],
['xara','Xara','Modern fintech and AI product landing page focused on conversational financial assistance and product experience.','uiux','https://sprightly-kringle-c9265c.netlify.app/',['HTML5','CSS3','JavaScript','Product UI'],'https://s.wordpress.com/mshots/v1/https%3A%2F%2Fsprightly-kringle-c9265c.netlify.app%2F?w=1200'],
['rivtaf-golf-estate','Rivtaf Golf Estate','Luxury real-estate website concept featuring property presentation, golf lifestyle sections and an image gallery.','uiux','https://rivtaf-golf-estate.netlify.app/',['HTML5','CSS3','JavaScript','Gallery'],'https://s.wordpress.com/mshots/v1/https%3A%2F%2Frivtaf-golf-estate.netlify.app%2F?w=1200'],
['exclusive-store','Exclusive','Modern Nigerian fashion marketplace interface with category navigation and product discovery.','web','https://strong-bonbon-839ae0.netlify.app/',['HTML5','CSS3','JavaScript'],'https://s.wordpress.com/mshots/v1/https%3A%2F%2Fstrong-bonbon-839ae0.netlify.app%2F?w=1200']
];const button=document.getElementById('seedPortfolio');button.disabled=true;try{await Promise.all(projects.map(async([id,title,description,category,url,technologies,thumbnail])=>{const ref=doc(db,'projects',id),existing=await getDoc(ref);const data={title,description,category,categoryLabel:category==='web'?'Web Development':'UI/UX',url,liveUrl:url,thumbnail,technologies,featured:true,notifyUsers:false,updatedAt:serverTimestamp()};if(!existing.exists())data.createdAt=serverTimestamp();return setDoc(ref,data,{merge:true});}));alert('Verified projects seeded successfully.');}catch(error){console.error('Seed failed',error);alert('Seeding failed. Confirm the active admin document and Firestore rules.');}finally{button.disabled=false;}}