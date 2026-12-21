const labels = {
  wars_ended: ['⚔︎','Zakończone wojny'],
  wars_won: ['♛','Wygrane wojny'],
  grandchildren_born: ['✿','Urodzone wnuczęta']
};
function showChanges(report) {
  const panel = document.getElementById('zmiany');
  panel.replaceChildren();
  panel.hidden = !report.previous_report_number;
  if (panel.hidden) return;
  const compact = panel.classList.contains('versionA');
  function add(parent, tag, text = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }
  const heading = add(panel,'div');
  heading.className = 'heading';
  add(heading,'h2',compact ? 'Od ostatniego raportu' : 'Bilans królestwa');
  add(heading,'span',report.previous_report_date+' – '+report.report_date);
  const list = add(panel,'div');
  list.className = 'balance';
  if (!compact) {
    const head = add(list,'div');
    for (const text of ['Wskaźnik','Raport '+report.previous_report_number,'Raport '+report.report_number,'Zmiana']) add(head,'span',text);
    head.className = 'columns';
  }
  for (const [key,[symbol,title]] of Object.entries(labels)) {
    const pair = report.changes?.[key];
    if (!pair) continue;
    const [before,after] = pair.map(Number);
    const diff = after-before;
    const row = add(list,'div');
    const label = add(row,'div');
    add(label,'i',symbol);
    add(label,'span',title);
    add(row,'span',before);
    if (compact) add(row,'span','⟶');
    add(row,'b',after);
    add(row,'em',(diff>0?'+':'')+diff);
  }
  if (report.changes?.wars_ended && report.changes?.wars_won) {
    const ended = report.changes.wars_ended;
    const won = report.changes.wars_won;
    if (ended[1]-ended[0]===1 && won[1]-won[0]===1)
      add(panel,'p','Jedyna wojna zakończona w tym okresie przyniosła zwycięstwo.');
  }
}
showChanges(JSON.parse(document.getElementById('report').textContent));
