// Set the page nonce before loading OpenUI, which creates runtime styles.
window.__nonce__ = document.querySelector('meta[name="openui-style-nonce"]').content;
import('./app.jsx');
