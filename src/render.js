import { selectionId, selectedWords } from './core/state.js';

const element = (name, className, text) => {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
export function renderResults(container, state) {
  container.replaceChildren();
  if (!state.analysis) return;
  const toolbar = element('div', 'category-toolbar');
  const filterToggle = element('button', 'category-trigger', 'Categories');
  filterToggle.type = 'button';
  filterToggle.id = 'categories-toggle';
  filterToggle.setAttribute('aria-expanded', 'false');
  filterToggle.setAttribute('aria-controls', 'category-panel');
  const filterChevron = element('span', 'chevron');
  filterChevron.setAttribute('aria-hidden', 'true');
  filterToggle.append(filterChevron);
  toolbar.append(filterToggle);
  container.append(toolbar);
  const filters = element('fieldset', 'category-box');
  filters.id = 'category-panel';
  filters.hidden = true;
  const legend = element('legend', 'sr-only', 'Categories');
  filters.append(legend);
  const options = element('div', 'category-options');
  for (const [i, group] of state.analysis.groups.entries()) {
    const label = element('label', 'category-option');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = state.visible.has(group.tag);
    input.dataset.filter = group.tag;
    input.id = `filter-${i}`;
    label.append(input, document.createTextNode(group.label));
    options.append(label);
  }
  filters.append(options);
  container.append(filters);
  const groups = element('div', 'groups');
  for (const [i, group] of state.analysis.groups.entries()) {
    const section = element('section', 'keyword-group');
    section.dataset.group = group.tag;
    section.hidden = !state.visible.has(group.tag);
    const heading = element('h3');
    const toggle = element('button', 'group-toggle');
    toggle.type = 'button';
    toggle.dataset.toggle = group.tag;
    toggle.id = `group-heading-${i}`;
    toggle.setAttribute('aria-expanded', String(state.expanded.has(group.tag)));
    toggle.setAttribute('aria-controls', `group-content-${i}`);
    const chevron = element('span', 'chevron');
    chevron.setAttribute('aria-hidden', 'true');
    const title = element('span', 'group-name', group.label);
    const count = element('span', 'group-count', `(${group.words.length} ${group.words.length === 1 ? 'word' : 'words'})`);
    toggle.append(chevron, title, count);
    heading.append(toggle);
    const content = element('div', 'word-list');
    content.id = `group-content-${i}`;
    content.setAttribute('role', 'group');
    content.setAttribute('aria-labelledby', toggle.id);
    content.hidden = !state.expanded.has(group.tag);
    for (const word of group.words) {
      const button = element('button', 'word');
      button.type = 'button';
      button.dataset.word = selectionId(group.tag, word.key);
      button.setAttribute('aria-pressed', String(state.selected.has(button.dataset.word)));
      const check = element('span', 'word-check', '✓');
      check.setAttribute('aria-hidden', 'true');
      button.append(check, document.createTextNode(word.value));
      content.append(button);
    }
    section.append(heading, content);
    groups.append(section);
  }
  container.append(groups);
  const noVisible = element('p', 'message', 'Choose a category to show its keywords.');
  noVisible.id = 'no-visible';
  noVisible.hidden = state.visible.size > 0;
  container.append(noVisible);
}
export function updateSelection(state, { bar, count }) {
  const words = selectedWords(state);
  bar.hidden = words.length === 0;
  count.textContent = `${words.length} selected`;
}
