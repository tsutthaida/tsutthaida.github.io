document.querySelectorAll('pre').forEach((pre) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-button';
  button.textContent = 'コピー';
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(pre.innerText);
    button.textContent = 'コピー済み';
    setTimeout(() => { button.textContent = 'コピー'; }, 1500);
  });
  pre.parentNode.insertBefore(button, pre);
});
