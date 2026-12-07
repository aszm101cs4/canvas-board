const authSection = document.getElementById('auth-section');
const boardSection = document.getElementById('board-section');
const domainInput = document.getElementById('domain-input');
const tokenInput = document.getElementById('token-input');
const connectBtn = document.getElementById('connect-btn');
const logoutBtn = document.getElementById('logout-btn');
const tasksContainer = document.getElementById('tasks-container');
const errorBanner = document.getElementById('error-banner');

// check session storage for saved token on page load
window.addEventListener('DOMContentLoaded', () => {
    const savedToken = sessionStorage.getItem('canvas_token');
    const savedDomain = sessionStorage.getItem('canvas_domain');
    if (savedToken && savedDomain) {
        tokenInput.value = savedToken;
        domainInput.value = savedDomain;
        fetchCanvasAssignments(savedToken, savedDomain);
    }
});

// request assignments from backend proxy
async function fetchCanvasAssignments(token, domain) {
    // clear previous errors + hide tasks while loading
    errorBanner.classList.add('hidden');
    tasksContainer.innerHTML = '';
    
    // disable connect button + show loading indicator
    connectBtn.disabled = true;
    connectBtn.textContent = 'Connecting...';

    try {
        // send GET request with bearer token authorization header
        const response = await fetch(`/api/canvas/assignments?domain=${encodeURIComponent(domain)}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'failed to authenticate with canvas');
        }

        // save valid credentials to session storage
        sessionStorage.setItem('canvas_token', token);
        sessionStorage.setItem('canvas_domain', domain);

        renderAssignments(data);
    } catch (err) {
        errorBanner.textContent = err.message;
        errorBanner.classList.remove('hidden');
        sessionStorage.removeItem('canvas_token');
    }
}

// render assignment task cards
function renderAssignments(assignments) {
    tasksContainer.innerHTML = '';

    if (assignments.length === 0) {
        tasksContainer.innerHTML = '<p>No upcoming assignments found!</p>';
    } else {
        assignments.forEach(assign => {
            const card = document.createElement('div');
            card.classList.add('task-card');

            const dueDate = assign.due_at ? new Date(assign.due_at).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            }) : 'No Due Date';

            card.innerHTML = `
                <div>
                    <div class="task-course">${assign.courseName}</div>
                    <div class="task-title">${assign.name}</div>
                    <div class="task-date">Due: ${dueDate}</div>
                </div>
                <a href="${assign.html_url}" target="_blank" style="color: #38bdf8; font-size: 0.85rem; text-decoration: none;">View in Canvas &rarr;</a>
            `;

            tasksContainer.appendChild(card);
        });
    }

    authSection.classList.add('hidden');
    boardSection.classList.remove('hidden');
}

connectBtn.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    const domain = domainInput.value.trim();
    if (!token || !domain) {
        alert('please enter both domain and personal access token');
        return;
    }
    fetchCanvasAssignments(token, domain);
});

logoutBtn.addEventListener('click', () => {
    sessionStorage.clear();
    boardSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    tokenInput.value = '';
});