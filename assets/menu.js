const toggle = document.querySelector('.menu')
const links = document.getElementById('links')
function showMenu(show) {
  toggle.setAttribute('aria-expanded', String(show))
  links.classList.toggle('open', show)
}
toggle.addEventListener('click', () => showMenu(!links.classList.contains('open')))
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) showMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && links.classList.contains('open')) {
    showMenu(false)
    toggle.focus()
  }
})
