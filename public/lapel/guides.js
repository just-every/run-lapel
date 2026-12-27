const guides = document.querySelector('.lp-docs nav details')
const search = guides.querySelector('input')
const result = guides.querySelector('[role=status]')
const articles = Array.from(guides.querySelectorAll('a'))
const narrow = window.matchMedia('(max-width: 965px)')
function setMenu() {
  guides.open = !narrow.matches
}
setMenu()
narrow.addEventListener('change', setMenu)
search.hidden = false
search.addEventListener('input', () => {
  const words = search.value.toLowerCase().trim().split(/\s+/)
  for (const link of articles) {
    const content = link.dataset.topics.toLowerCase()
    link.hidden = !words.every(word => content.includes(word))
  }
  result.textContent = articles.some(link => !link.hidden) ? '' : 'No guides found. Try another word.'
})
