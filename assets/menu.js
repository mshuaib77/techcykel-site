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

// Serve the example without running an evaluation or sending any form data.
const example = document.getElementById('example')
const preview = document.getElementById('show-example')
const testerLink = document.getElementById('tester-link')
const accessNote = document.getElementById('access-note')
const privateNote = accessNote.textContent

async function checkAccess() {
  testerLink.hidden = true
  accessNote.textContent = privateNote
  try {
    const response = await fetch('/evaluate', {cache:'no-store', signal:AbortSignal.timeout(4500)})
    if (!response.ok) return
    const status = await response.json()
    if (status.ready !== true || status.schema_version !== '1') return
    if (status.gate === true) {
      accessNote.textContent = 'Invited testers can continue with a private code.'
      testerLink.textContent = 'Open private beta'
    } else if (status.gate === false && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
      accessNote.textContent = 'This local demo uses built-in examples and rules.'
      testerLink.textContent = 'Open local demo'
    } else return
    testerLink.hidden = false
  } catch {
    // The sample still works on a static host or when the function is unavailable.
  }
}

if (typeof example.showModal === 'function') {
  preview.hidden = false
  preview.addEventListener('click', () => {
    example.showModal()
    checkAccess()
  })
  document.getElementById('close-example').addEventListener('click', () => example.close())
}
