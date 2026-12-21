// One point per prediction. Rechecking preserves each pupil's entries.
for (const form of document.querySelectorAll('form[data-predict]')) {
  const fields = [...form.querySelectorAll('[data-right]')];
  const result = form.querySelector('[role=status]');
  const model = form.querySelector('details');
  function resetFeedback() {
    result.textContent = '';
    fields.forEach(field => field.removeAttribute('aria-invalid'));
    model.open = false;
    model.hidden = true;
  }
  form.addEventListener('input', resetFeedback);
  form.addEventListener('reset', resetFeedback);
  form.addEventListener('submit', event => {
    event.preventDefault();
    let marks = 0;
    for (const field of fields) {
      const correct = field.type === 'number'
        ? field.valueAsNumber === Number(field.dataset.right)
        : field.value === field.dataset.right;
      if (correct) marks++;
      field.setAttribute('aria-invalid', String(!correct));
    }
    result.className = 'feedback ' + (marks === fields.length ? 'good' : 'bad');
    result.textContent = marks + ' / ' + fields.length +
      (marks === fields.length ? ' · Correct. Compare the working below.' : ' · Review the highlighted entries. Use the working below or try again.');
    model.hidden = false;
    model.open = true;
  });
  resetFeedback();
}
