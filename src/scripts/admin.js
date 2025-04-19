async function saveChanges(slug, content) {
  const fs = require('fs');
  const path = `src/content/blog/de/${slug}.md`;
  fs.writeFile(path, content, (err) => {
    if (err) {
      console.error(err);
    } else {
      console.log('File saved!');
    }
  });
}

document.querySelector('#save').addEventListener('click', () => {
  const textarea = document.querySelector('#content');
  if (textarea) {
    // Get the postSlug from the data attribute
    const postSlug = document.querySelector('#save').dataset.slug;
    saveChanges(postSlug, textarea.value);
  }
});
