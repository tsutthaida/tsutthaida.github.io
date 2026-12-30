---
layout: default
title: 記事一覧
permalink: /blog/
---

# Tsutt Notes

{{ site.description }}

<input id="search" type="search" placeholder="記事を検索" aria-label="記事を検索">
<ul id="post-list" class="post-list">
{% for post in site.posts %}
  <li data-title="{{ post.title | downcase }}" data-tags="{{ post.tags | join: ' ' | downcase }}">
    <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%Y-%m-%d" }}</time>
    <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
    {% if post.description %}<p>{{ post.description }}</p>{% endif %}
  </li>
{% endfor %}
</ul>

<script>
const search = document.getElementById('search');
const items = [...document.querySelectorAll('#post-list li')];
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase();
  items.forEach(item => {
    item.hidden = q && !`${item.dataset.title} ${item.dataset.tags}`.includes(q);
  });
});
</script>
