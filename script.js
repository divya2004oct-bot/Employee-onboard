const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const apiGet = async url => (await fetch(url, { credentials: 'same-origin' })).json();
const apiPost = async (url, body) => (await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
  credentials: 'same-origin'
})).json();

function hideAll() {
  $$('.login-screen').forEach(el => el.classList.add('hidden'));
}

document.querySelectorAll('.back-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    hideAll();
    $('#main-login-screen').classList.remove('hidden');
  });
});

$('#show-admin-login').onclick = () => { hideAll(); $('#admin-login-screen').classList.remove('hidden'); };
$('#show-employee-login').onclick = () => { hideAll(); $('#employee-login-screen').classList.remove('hidden'); };
$('#show-register').onclick = () => { hideAll(); $('#register-screen').classList.remove('hidden'); };

document.querySelectorAll('#admin-login-form, #employee-login-form').forEach(form => {
  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = await apiPost('/api/login', {
      username: fd.get('username'),
      password: fd.get('password')
    });
    if (res.error) return alert('Login failed: ' + res.error);
    const who = await apiGet('/api/whoami');
    if (who.authenticated) openApp(who);
  };
});

$('#register-form').addEventListener('submit', async e => {
  e.preventDefault();
  const inputs = document.querySelectorAll('#register-screen input');
  const username = inputs[0].value.trim();
  const full_name = inputs[1].value.trim() || username;
  const email = inputs[2].value.trim();
  const password = inputs[3].value;
  const role = document.querySelector('#register-screen input[name="role"]:checked').value;

  if (!username || !email || !password) {
    alert('Please fill Username, Email, and Password');
    return;
  }

  const payload = { username, password, email, full_name, role };
  const res = await apiPost('/api/register', payload);

  if (res.error) {
    alert('Registration failed: ' + res.error);
  } else {
    alert('Registration successful! You can now login as ' + role.toUpperCase());
    hideAll();
    $('#main-login-screen').classList.remove('hidden');
  }
});

async function openApp(user) {
  hideAll();
  $('#app').classList.remove('hidden');
  window.WHO = user;
  $('#whoami').textContent = `${user.full_name || user.username} (${user.role.toUpperCase()})`;

  const isAdmin = user.role === 'admin';
  $$('.admin-only').forEach(el => el.style.display = isAdmin ? 'block' : 'none');
  $$('.employee-only').forEach(el => el.style.display = isAdmin ? 'none' : 'block');

  document.querySelectorAll('.side-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

  const dashBtn = $('.side-btn[data-target="dash"]');
  dashBtn.classList.add('active');
  $('#dash').classList.add('active');
  $('#page-title').textContent = 'Dashboard';

  loadStats();
  loadEmployees();
  loadLeaves();
  loadTrainings();
  if (!isAdmin) loadMyProfile();
}

document.querySelectorAll('.side-btn').forEach(btn => {
  btn.onclick = () => {
    $$('.side-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $$('.view').forEach(v => v.classList.remove('active'));
    const target = $(`#${btn.dataset.target}`);
    if (target) target.classList.add('active');
    $('#page-title').textContent = btn.textContent.trim();
  };
});

$('#btn-logout').onclick = async () => {
  await apiPost('/api/logout', {});
  location.reload();
};

async function loadStats() {
  try {
    const d = await apiGet('/api/stats');
    if (window.WHO && window.WHO.role === 'admin') {
      $('#stat-employees').textContent = `Employees: ${d.employees || 0}`;
      $('#stat-trainings').textContent = `Trainings: ${d.trainings || 0}`;
      $('#stat-leaves').textContent = `Leaves: ${d.leaves || 0}`;
      $('#stat-pending').textContent = `Pending: ${d.pending_leaves || 0}`;
    } else {
      $('#stat-my-docs').textContent = `My Documents: ${d.my_documents || 0}`;
      $('#stat-my-leaves').textContent = `My Leaves: ${d.my_leaves || 0}`;
      $('#stat-my-pending').textContent = `Pending: ${d.pending_leaves || 0}`;
    }
  } catch (err) {}
}

async function loadEmployees() {
  try {
    const data = await apiGet('/api/employees');
    $('#employees-table tbody').innerHTML = data.map((e, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${e.name}</td>
        <td>${e.reg_no}</td>
        <td>${e.department || ''}</td>
        <td>${e.position || ''}</td>
        <td>${e.doc_count || 0}</td>
        <td class="admin-only">
          <button onclick="alert('Edit not implemented')">Edit</button>
          <button onclick="alert('Delete not implemented')">Delete</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {}
}

async function loadMyProfile() {
  try {
    const emp = await apiGet('/api/me/employee');
    $('#my-profile-info').innerHTML = `
      <div><strong>Name:</strong> ${emp.name}</div>
      <div><strong>Reg No:</strong> ${emp.reg_no}</div>
      <div><strong>Department:</strong> ${emp.department}</div>
      <div><strong>Position:</strong> ${emp.position}</div>
      <div><strong>Joined:</strong> ${new Date(emp.joined_on).toLocaleDateString()}</div>
    `;
    const docs = await apiGet('/api/me/documents');
    $('#my-docs-list').innerHTML = docs.length ? docs.map(d => `<li>${d.filename}</li>`).join('') : '<li>No documents</li>';
  } catch (err) {}
}

$('#my-upload-form').onsubmit = async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const res = await fetch('/api/me/upload', { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json());
  if (res.ok) {
    alert('Uploaded!');
    e.target.reset();
    loadMyProfile();
  }
};

async function loadLeaves() {
  try {
    const data = await apiGet('/api/leaves');
    const isAdmin = window.WHO && window.WHO.role === 'admin';
    
    $('#leaves-list').innerHTML = data.map(l => `
      <div class="leave-card ${l.status.toLowerCase()}">
        <div class="leave-header">
          <div>
            <strong>${l.employee_name}</strong><br>
            ${l.start_date} → ${l.end_date}<br>
            ${l.reason}
          </div>
          <div>
            <span style="color:${l.status === 'Approved' ? '#4ade80' : l.status === 'Rejected' ? '#f87171' : '#fbbf24'}">${l.status}</span>
          </div>
        </div>
        ${isAdmin && l.status === 'Pending' ? `
          <div class="leave-actions">
            <button class="btn-approve" onclick="handleLeaveAction(${l.id}, 'approve')">Approve</button>
            <button class="btn-reject" onclick="handleLeaveAction(${l.id}, 'reject')">Reject</button>
          </div>
        ` : ''}
      </div>
    `).join('');
  } catch (err) {}
}

window.handleLeaveAction = async (id, action) => {
  try {
    const res = await apiPost(`/api/leaves/${id}/action`, { action });
    if (res.ok) {
      alert(`Leave ${action === 'approve' ? 'Approved' : 'Rejected'}!`);
      loadLeaves();
      loadStats();
    }
  } catch (err) {
    alert('Failed to process leave action');
  }
};

async function loadTrainings() {
  try {
    const data = await apiGet('/api/trainings');
    $('#training-list').innerHTML = data.map(t => `
      <div class="training-card">
        <h4>${t.title}</h4>
        <div class="training-meta">
          ${t.department || 'All'} - ${t.position || 'All'}
        </div>
        <p>${t.description || ''}</p>
        ${window.WHO && window.WHO.role === 'admin' ? `
          <div class="training-actions">
            <button onclick="deleteTraining(${t.id})">Delete</button>
          </div>
        ` : ''}
      </div>
    `).join('');
  } catch (err) {}
}

window.deleteTraining = async (id) => {
  if (!confirm('Delete this training?')) return;
  try {
    await fetch(`/api/trainings/${id}`, { method: 'DELETE', credentials: 'same-origin' });
    alert('Training deleted!');
    loadTrainings();
    loadStats();
  } catch (err) {
    alert('Failed to delete training');
  }
};

$('#training-form').onsubmit = async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const res = await apiPost('/api/trainings', {
    title: fd.get('title'),
    department: fd.get('department'),
    position: fd.get('position'),
    description: fd.get('description')
  });
  if (res.ok) {
    alert('Training created!');
    e.target.reset();
    loadTrainings();
    loadStats();
  }
};

$('#leave-form').onsubmit = async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    start_date: fd.get('start_date'),
    end_date: fd.get('end_date'),
    reason: fd.get('reason')
  };
  
  if (window.WHO && window.WHO.role === 'admin') {
    const empId = $('#leave-employee').value;
    if (empId) payload.employee_id = parseInt(empId);
  }
  
  const res = await apiPost('/api/leaves', payload);
  if (res.ok) {
    alert('Leave application submitted!');
    e.target.reset();
    loadLeaves();
    loadStats();
  }
};

$('#emp-form').onsubmit = async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const res = await apiPost('/api/employees', {
    name: fd.get('name'),
    reg_no: fd.get('reg_no'),
    department: fd.get('department'),
    position: fd.get('position')
  });
  if (res.error) {
    alert('Error: ' + res.error);
  } else {
    alert('Employee added!');
    e.target.reset();
    loadEmployees();
    loadStats();
  }
};

$('#chat-form').onsubmit = async e => {
  e.preventDefault();
  const msg = $('#chat-input').value.trim();
  if (!msg) return;
  
  const log = $('#chat-log');
  log.innerHTML += `<div class="you"><strong>You:</strong> ${msg}</div>`;
  $('#chat-input').value = '';
  
  log.innerHTML += `<div class="bot"><strong>Bot:</strong> <span class="typing"><span></span><span></span><span></span></span></div>`;
  log.scrollTop = log.scrollHeight;
  
  try {
    const res = await apiPost('/api/chat', { message: msg });
    log.lastElementChild.innerHTML = `<strong>Bot:</strong> ${res.reply}`;
  } catch (err) {
    log.lastElementChild.innerHTML = `<strong>Bot:</strong> Error: ${err.message}`;
  }
  log.scrollTop = log.scrollHeight;
};

(async () => {
  const who = await apiGet('/api/whoami');
  if (who.authenticated) {
    openApp(who);
  } else {
    $('#main-login-screen').classList.remove('hidden');
  }
})();