// Profile page: switching between the Pins, Boards and Following tabs

const tabButtons = document.querySelectorAll('.pill-tab');
const tabPanes = document.querySelectorAll('.pane');

const showTab = (paneId) => {
  tabPanes.forEach((pane) => {
    pane.classList.toggle('hidden', pane.id !== paneId);
  });
  tabButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === paneId);
  });
};

tabButtons.forEach((button) => {
  button.addEventListener('click', () => showTab(button.dataset.tab));
});