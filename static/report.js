window.WeatherReports = {
    attach(message, answer) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'response-report';
        button.textContent = 'Report response';
        message.append(button);
        button.addEventListener('click', () => {
            button.disabled = true;
            const form = document.createElement('form');
            form.className = 'response-report-form';
            const label = document.createElement('label');
            label.textContent = 'Send this answer for review. Optional note:';
            const note = document.createElement('textarea');
            note.maxLength = 500;
            label.append(note);
            const submit = document.createElement('button');
            submit.type = 'submit';
            submit.textContent = 'Send report';
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            const status = document.createElement('p');
            status.setAttribute('role', 'status');
            form.append(label, submit, cancel, status);
            message.append(form);
            cancel.onclick = () => { form.remove(); button.disabled = false; };
            form.onsubmit = async event => {
                event.preventDefault();
                submit.disabled = true;
                cancel.disabled = true;
                try {
                    const response = await fetch('/api/report', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({answer: answer.slice(0, 6000), note: note.value})});
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || 'Report unavailable. Please retry.');
                    form.remove();
                    button.textContent = 'Reported · ' + result.reference;
                } catch (error) {
                    status.textContent = error.message;
                    submit.disabled = false;
                    cancel.disabled = false;
                }
            };
        });
    }
};
