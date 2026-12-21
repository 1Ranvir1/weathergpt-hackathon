const login = document.getElementById('admin-login');
const input = document.getElementById('admin-token');
const panel = document.getElementById('report-panel');
const list = document.getElementById('report-list');
const status = document.getElementById('admin-status');
let token = '';
let generation = 0;

const lock = () => {
    generation++;
    token = '';
    input.value = '';
    list.replaceChildren();
    panel.hidden = true;
    login.hidden = false;
    status.textContent = '';
};

async function request(path, body) {
    const headers = {Authorization: 'Bearer ' + token};
    const options = {headers, cache:'no-store'};
    if (body) {
        options.method = 'POST';
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Report service unavailable.');
    return data;
}

function paragraph(text) {
    const p = document.createElement('p');
    p.textContent = text;
    return p;
}

async function refresh() {
    const current = ++generation;
    status.textContent = 'Loading reports…';
    try {
        const data = await request('/api/admin/reports');
        if (current !== generation) return;
        login.hidden = true;
        panel.hidden = false;
        list.replaceChildren();
        for (const report of data.reports) {
            const card = document.createElement('section');
            card.className = 'admin-report';
            const heading = document.createElement('h2');
            heading.textContent = report.reference;
            const date = paragraph(new Date(report.created * 1000).toLocaleString());
            date.className = 'status';
            const answer = paragraph(report.answer);
            answer.className = 'admin-answer';
            const note = paragraph(report.note ? 'Note: ' + report.note : 'No note provided.');
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = 'Delete report';
            remove.addEventListener('click', async () => {
                if (!confirm('Permanently delete this report?')) return;
                remove.disabled = true;
                try {
                    await request('/api/admin/reports/delete', {reference:report.reference});
                    if (token) await refresh();
                } catch (error) {
                    if (token) status.textContent = error.message;
                    remove.disabled = false;
                }
            });
            card.append(heading, date, answer, note, remove);
            list.append(card);
        }
        status.textContent = `${data.reports.length} recent report(s) · ${data.persistent ? 'Persistent database' : 'Local storage'}`;
    } catch (error) {
        if (current !== generation) return;
        lock();
        status.textContent = error.message;
    }
}

login.addEventListener('submit', event => {
    event.preventDefault();
    token = input.value.trim();
    input.value = '';
    if (token) refresh();
});
document.getElementById('refresh-reports').addEventListener('click', refresh);
document.getElementById('lock-reports').addEventListener('click', lock);
window.addEventListener('pagehide', lock);
