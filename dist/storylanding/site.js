(() => {
'use strict';
const $ = sel => document.querySelector(sel), all=sel=>Array.from(document.querySelectorAll(sel));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const menu=$('#mobilemenu'), trigger=$('.menuToggle');
function toggleMenu(open){
 menu.hidden=!open;
 trigger.setAttribute('aria-expanded',String(open));
 trigger.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
}
trigger.onclick=()=>toggleMenu(menu.hidden);
document.addEventListener('click',e=>{
 if(!menu.hidden&&!e.target.closest('.menuToggle'))toggleMenu(false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!menu.hidden){toggleMenu(false);trigger.focus()}
});
document.addEventListener('focusin',e=>{if(!menu.hidden&&!e.target.closest('.mast'))toggleMenu(false)});
window.matchMedia('(min-width:921px)').addEventListener('change',()=>toggleMenu(false));
const story=[
 ['Шторм','Легко потерять ориентиры.','Какие технологии действительно нужны вашему бизнесу?'],
 ['Рация','Кому доверять?','Как оценить работу специалиста, если вы знаете о предмете меньше, чем он?'],
 ['Фонарь','Вы не один.','Я был по обе стороны. И заказывал разработку, и руководил ею.'],
 ['Рука','На вашей стороне.','Борис Бачурин. Системный архитектор, IT-консультант, технический директор.'],
 ['Причал','Только вперёд.','Технологии должны помогать бизнесу зарабатывать деньги.']
];
const thumbs=all('.thumb'), steps=all('.segments button'), layers=all('.shot');
let picked=0;
function highlight(i){
 thumbs.forEach((b,j)=>b.classList.toggle('active',i===j));
 $('#sceneNo').textContent='0'+(i+1);
 $('#sceneName').textContent=story[i][0];
}
thumbs.forEach((b,i)=>{
 b.addEventListener('mouseenter',()=>highlight(i));
 b.addEventListener('focus',()=>highlight(i));
 b.addEventListener('blur',()=>highlight(picked));
});
$('.frames').addEventListener('mouseleave',()=>highlight(picked));

const film=$('#film'), pause=$('#pause'), next=$('#next'), back=$('#back');
const perScene=6000,total=story.length*perScene;
let index=-1, time=0, playing=false, stamp=0, frame=0;
const icons={pause:'M4 3H8V17H4ZM12 3H16V17H12Z',play:'M4 2L18 10L4 18Z',replay:'M2 1v7h7L6.35 5.45A6 6 0 1 1 4 11H2A8 8 0 1 0 5 4Z'};
function controls(){
 const end=time>=total;
 const action=end?'Смотреть снова':playing?'Пауза':'Продолжить просмотр';
 pause.setAttribute('aria-label',action);pause.title=action;
 pause.querySelector('path').setAttribute('d',end?icons.replay:playing?icons.pause:icons.play);
}
function render(){
 const i=Math.min(story.length,Math.floor(time/perScene));
 if(i!==index){
  index=i;
  const [name,headline,copy]=story[i] || ['Эпилог','Вы определяете курс.','Я помогу вам его выдержать.'];
  picked=Math.min(i,story.length-1);
  layers.forEach((l,n)=>l.classList.toggle('on',n===i));
  steps.forEach((b,n)=>b.setAttribute('aria-current',String(n===i)));
  $('#sceneTitle').textContent=i===story.length?name:'Сцена 0'+(i+1)+' / 05  ·  '+name;
  $('#line').textContent=headline;
  $('#caption').textContent=copy;
  back.disabled=i===0;
  next.textContent=i===story.length?'Что входит':i===story.length-1?'Эпилог':'Дальше';
  if(!reduced.matches)$('.subtitles').animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:500,easing:'ease-out'});
 }
 steps.forEach((b,n)=>b.style.setProperty('--ratio',String(Math.min(1,Math.max(0,time/perScene-n)))));
 const counter='0:'+String(Math.floor(time/1000)).padStart(2,'0')+' / 0:30';
 if($('.elapsed').textContent!==counter)$('.elapsed').textContent=counter;
}
function tick(now){
 if(!playing || !film.open)return;
 time=Math.max(0,Math.min(total,time+Math.max(0,now-stamp)));stamp=now;render();
 if(time>=total){playing=false;controls();return}
 frame=requestAnimationFrame(tick);
}
function play(on){
 cancelAnimationFrame(frame);playing=on;
 if(on){if(time>=total)time=0;stamp=performance.now();frame=requestAnimationFrame(tick)}
 controls();
}
function seek(i){
 time=Math.min(story.length-1,Math.max(0,i))*perScene;
 stamp=performance.now();render();controls();
}
function openFilm(i){
 if(film.open)return;
 toggleMenu(false);
 film.showModal();index=-1;seek(i);play(!reduced.matches);
}
all('[data-start]').forEach(b=>b.onclick=()=>openFilm(Number(b.dataset.start)));
steps.forEach((b,i)=>b.onclick=()=>seek(i));
pause.onclick=()=>play(!playing);
next.onclick=()=>{
 if(index===story.length){
  film.close();
  $('#product').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  $('#product-title').focus({preventScroll:true});
 } else if(index===story.length-1){
  time=total; play(false);render();
 } else seek(index+1);
};
back.onclick=()=>seek(index-1);
$('.closeFilm').onclick=()=>film.close();
film.addEventListener('close',()=>{play(false);highlight(picked)});
film.addEventListener('keydown',e=>{
 if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
  e.preventDefault();seek(({ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:story.length-1})[e.key]);
 }
});
let swipe=null;
film.addEventListener('touchstart',e=>{swipe=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null},{passive:true});
film.addEventListener('touchend',e=>{
 if(!swipe)return;
 const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
 if(Math.abs(dx)>48 && Math.abs(dx)>1.5*Math.abs(dy))seek(index+(dx<0?1:-1));
 swipe=null;
},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)play(false)});
reduced.addEventListener('change',()=>{if(reduced.matches&&playing)play(false)});
if('IntersectionObserver'in window){
 const observe=new IntersectionObserver((entries)=>{
 entries.forEach(entry=>{
 if(entry.isIntersecting){
   if(!reduced.matches)entry.target.animate([{transform:'translateY(16px)',opacity:.12},{transform:'translateY(0px)',opacity:1}],{duration:690,easing:'cubic-bezier(.22,.64,.2,.98)'});
   observe.unobserve(entry.target);
 }
 })},{threshold:0.09});
 all('.show').forEach(el=>observe.observe(el));
}
})();
