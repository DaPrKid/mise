import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ClipboardPaste,
  Copy,
  FileText,
  Globe,
  Info,
  ListChecks,
  LoaderCircle,
  Mic,
  Play,
  Sparkles,
  Upload
} from 'lucide-react';
import RecipeEditor from '../components/RecipeEditor.jsx';
import { api } from '../api.js';
import { copyText } from '../lib/format.js';
import { fetchImageAsDataUrl, resizeImageFile } from '../lib/image.js';
import { audioFileToPcmBase64 } from '../lib/audio.js';
import { findDuplicateRecipe } from '../lib/duplicates.js';

const DRAFT_KEY = 'mise_import_draft_v1';
const EDITOR_DRAFT_KEY = 'mise_import_editor_v1';

function readStoredDraft() {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredDraft(draft) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Photo data can fill the storage quota. Keep the rest of the draft instead.
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, photoDataUrl: '' }));
    } catch {
      // The draft still works in memory.
    }
  }
}

function clearStoredDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

function removeEditorDraft() {
  try {
    window.localStorage.removeItem(EDITOR_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

function readFileDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not open that file. Try another file.'));
    reader.readAsDataURL(file);
  });
}

const SOURCES = [
  {
    key: 'paste',
    label: 'Paste text',
    blurb: 'Copied from anywhere',
    icon: ClipboardPaste,
    color: '#b54a2b',
    soft: '#f7e0d5'
  },
  {
    key: 'url',
    label: 'Website link',
    blurb: 'Read one or many pages',
    icon: Globe,
    color: '#336270',
    soft: '#dcebee'
  },
  {
    key: 'video',
    label: 'Video link',
    blurb: 'Captions, speech or text',
    icon: Play,
    color: '#7c4b6d',
    soft: '#eee0ea'
  },
  {
    key: 'photo',
    label: 'Photo',
    blurb: 'Read text from a picture',
    icon: Camera,
    color: '#4c6d55',
    soft: '#e2eee4'
  }
];

const HELP = {
  paste: {
    title: 'Any recipe, however you copied it.',
    steps: [
      'Paste the text exactly as you copied it. Headings are helpful, but not required.',
      'We look for the title, ingredients, method, times and cookware.',
      'Check the draft, tweak anything, then save it to your kitchen.'
    ],
    tip: 'Best results: keep one ingredient or step per line, with a heading like “Ingredients”. “Paste from clipboard” fills the box with what you copied. Add the page link if you want to keep it with the recipe.'
  },
  url: {
    title: 'A link is all we need to start.',
    steps: [
      'Paste a public link to a recipe page. You can also paste several links on separate lines and read them one by one.',
      'We look for structured recipe data first, then the recipe card on the page.',
      'If a site blocks us, use the browser bookmarklet above or the Paste text tab.'
    ],
    tip: 'Most food blogs and recipe sites work with a plain link. If a site blocks us, mise tries an archived copy and a reader copy on its own. When those miss, the bookmarklet reads the page in your browser.'
  },
  video: {
    title: 'Recipes from your favourite cooking videos.',
    steps: [
      'Paste a YouTube, Vimeo, TikTok or public Instagram link. For Instagram posts and reels we read the caption and the photo from the public embed page.',
      'When a reel, TikTok or other video page has no written recipe, mise listens to the video and reads the spoken words. It can listen to longer clips and stream links too.',
      'For a private Instagram post, copy its caption and paste it in the box below. The recipe draft comes from that text.',
      'No written recipe? Upload the video’s audio or a screen recording up to 3 minutes. We turn the speech into text on this server.',
      'Review the draft, fix anything, then save it to your kitchen.'
    ],
    tip: 'You can also paste the video description or transcript by hand. Great for videos that list ingredients in the description, and for private Instagram posts.'
  },
  photo: {
    title: 'Snap a recipe. We will read it.',
    steps: [
      'Take a photo on your phone, or upload a bright, sharp photo, a screenshot or a PDF with the recipe text in view.',
      'Our text reader pulls out the lines and sorts them into a recipe draft.',
      'Fix any words the scan misread, then save it to your kitchen.'
    ],
    tip: 'Best results: good light, a straight angle, and the full ingredient list and method in view. On a phone, press “Take a photo”. On a computer, press Ctrl+V to paste a screenshot straight into the Photo tab.'
  }
};

const SAMPLE_PASTE = `Crispy Chickpea Pasta

A 20-minute pantry dinner with golden chickpeas, garlicky tomatoes and a little lemon.

Prep time: 10 minutes
Cook time: 15 minutes
Serves 4

Ingredients
8 oz rigatoni or penne
3 tbsp olive oil
1 can (15 oz) chickpeas, drained and dried
3 cloves garlic, minced
1 can (14 oz) crushed tomatoes
1 tsp smoked paprika
1/2 tsp chili flakes
1 lemon, zested
1/2 cup grated parmesan
Salt and pepper to taste

Instructions
1. Bring a large pot of salted water to a boil. Cook the pasta until al dente; reserve 1/2 cup pasta water.
2. Heat 2 tbsp olive oil in a large skillet over medium-high heat. Add the chickpeas and cook until golden and crisp, about 6 minutes. Transfer to a bowl.
3. Add the remaining oil, garlic, smoked paprika and chili flakes to the skillet. Cook for 30 seconds.
4. Stir in the crushed tomatoes and simmer for 5 minutes. Add the pasta, chickpeas, lemon zest and parmesan, loosening with pasta water.
5. Season to taste and serve warm.

Equipment
Large pot
Large skillet
Colander
Wooden spoon`;

const SAMPLE_URL = 'https://www.bbcgoodfood.com/recipes/classic-lasagne';
const SAMPLE_VIDEO = 'https://www.youtube.com/watch?v=LAYFxuyVo4Q';
const SAMPLE_PHOTO = '/images/photo-import-example.jpg';

function buildBookmarklet() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const code = `(function(){try{var out='';var nodes=document.querySelectorAll('script[type="application/ld+json"]');for(var i=0;i<nodes.length;i++){try{var d=JSON.parse(nodes[i].textContent);var stack=[d];while(stack.length){var n=stack.pop();if(!n||typeof n!=='object')continue;if(Array.isArray(n)){for(var k=0;k<n.length;k++)stack.push(n[k]);continue}var types=Array.isArray(n['@type'])?n['@type']:[n['@type']];var t=types.join(' ').toLowerCase();if(t.indexOf('recipe')>=0&&n.recipeIngredient){var lines=[n.name||document.title,''];if(n.description)lines.push(String(n.description).replace(/<[^>]+>/g,' ')+'\\\\n');lines.push('Ingredients');var ings=Array.isArray(n.recipeIngredient)?n.recipeIngredient:[n.recipeIngredient];for(var a=0;a<ings.length;a++)lines.push(String(ings[a]));lines.push('','Instructions');var walk=function(v){if(!v)return;if(typeof v==='string'){lines.push(v);return}if(Array.isArray(v)){for(var b=0;b<v.length;b++)walk(v[b]);return}if(v.itemListElement)walk(v.itemListElement);else if(v.text)walk(v.text);else if(v.name)walk(v.name)};walk(n.recipeInstructions||[]);out=lines.join('\\\\n');break}if(n['@graph'])stack.push(n['@graph'])}}catch(e){}if(out)break}if(!out){var main=document.querySelector('article')||document.querySelector('main')||document.body;out=(main?main.innerText:document.body.innerText).replace(/\\\\n{3,}/g,'\\\\n\\\\n').slice(0,60000)}var bytes=new TextEncoder().encode(out);var bin='';for(var j=0;j<bytes.length;j+=32768){bin+=String.fromCharCode.apply(null,bytes.subarray(j,j+32768))}window.open(${JSON.stringify(origin + '/import#page=')}+encodeURIComponent(btoa(bin))+'&url='+encodeURIComponent(location.href),'_blank')}catch(e){alert('Could not send this page to mise: '+e.message)}})()`;
  return `javascript:${encodeURIComponent(code).replace(/%20/g, ' ')}`;
}

// Splits typed text into links. One per line is best; commas, spaces and pasted sentences also work.
function parseLinks(raw) {
  const text = String(raw || '').trim();
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  const parts = matches.length ? matches : text.split(/[\s,]+/);
  const links = [];
  for (const part of parts) {
    const link = String(part || '').replace(/[),.;]+$/, '').trim();
    if (!link) continue;
    if (!links.includes(link)) links.push(link);
  }
  return links;
}

export default function ImportPage() {
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [source, setSource] = useState('paste');
  const [pasteText, setPasteText] = useState('');
  const [pasteUrl, setPasteUrl] = useState('');
  const [url, setUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [transcript, setTranscript] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [queue, setQueue] = useState([]);
  const [activeQueueUrl, setActiveQueueUrl] = useState('');
  const [batchCookbook, setBatchCookbook] = useState('');
  const [newCookbookTitle, setNewCookbookTitle] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [bookmarkNotice, setBookmarkNotice] = useState('');
  const [bookmarkCopied, setBookmarkCopied] = useState(false);
  const [blockedHelp, setBlockedHelp] = useState(false);
  const [clipboardBusy, setClipboardBusy] = useState(false);
  const bookmarkletRef = useRef(null);
  const speechInputRef = useRef(null);
  const autoRef = useRef(false);
  const hydratedRef = useRef(false);
  const bookmarkletHref = useMemo(() => buildBookmarklet(), []);

  const help = HELP[source];

  // Bring back the last draft after a reload or an accidental close, unless a new link asked for an import.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash || '';
    const hasAuto = params.has('url') || params.has('text') || params.has('title') || hash.startsWith('#page=');
    if (hasAuto) {
      clearStoredDraft();
      hydratedRef.current = true;
      return;
    }
    const draft = readStoredDraft();
    if (draft) {
      const hasContent = Boolean(
        draft.pasteText ||
          draft.pasteUrl ||
          draft.url ||
          draft.videoUrl ||
          draft.transcript ||
          draft.photoDataUrl ||
          draft.result ||
          (Array.isArray(draft.queue) && draft.queue.length)
      );
      if (hasContent) {
        if (['paste', 'url', 'video', 'photo'].includes(draft.source)) setSource(draft.source);
        setPasteText(draft.pasteText || '');
        setPasteUrl(draft.pasteUrl || '');
        setUrl(draft.url || '');
        setVideoUrl(draft.videoUrl || '');
        setTranscript(draft.transcript || '');
        setPhotoDataUrl(draft.photoDataUrl || '');
        setPhotoName(draft.photoName || '');
        if (draft.result && typeof draft.result === 'object') setResult(draft.result);
        if (Array.isArray(draft.queue)) {
          setQueue(
            draft.queue
              .filter((item) => item && typeof item.url === 'string')
              .map((item) => ({ ...item, status: item.status === 'reading' ? 'waiting' : item.status }))
          );
        }
        setActiveQueueUrl(draft.activeQueueUrl || '');
        setDraftRestored(true);
      }
    }
    hydratedRef.current = true;
  }, []);

  // Keep the draft on this device while the person works on it.
  useEffect(() => {
    if (!hydratedRef.current) return;
    const hasContent = Boolean(
      pasteText || pasteUrl || url || videoUrl || transcript || photoDataUrl || result || queue.length
    );
    if (!hasContent) {
      clearStoredDraft();
      return;
    }
    writeStoredDraft({
      source,
      pasteText,
      pasteUrl,
      url,
      videoUrl,
      transcript,
      photoDataUrl,
      photoName,
      result,
      queue,
      activeQueueUrl
    });
  }, [
    source,
    pasteText,
    pasteUrl,
    url,
    videoUrl,
    transcript,
    photoDataUrl,
    photoName,
    result,
    queue,
    activeQueueUrl
  ]);

  // Links from Find, shared links from a phone (share target) and ?url= links extract as soon as the page opens.
  useEffect(() => {
    if (autoRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const rawUrl = (params.get('url') || '').trim();
    const rawText = [params.get('title') || '', params.get('text') || ''].filter(Boolean).join('\n').trim();
    const shared = params.has('url') || params.has('text') || params.has('title');
    const textUrl = (rawText.match(/https?:\/\/[^\s]+/i) || [])[0] || '';
    const presetUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : textUrl;
    if (!presetUrl && !rawText) return;
    autoRef.current = true;
    if (shared) window.history.replaceState(null, '', window.location.pathname);
    const sharedCaption = rawText.replace(/https?:\/\/[^\s]+/ig, '').trim();
    const kind = presetUrl ? (/instagram\.com|instagr\.am/i.test(presetUrl) ? 'video' : 'url') : 'paste';
    if (kind === 'video') {
      setSource('video');
      setVideoUrl(presetUrl);
      if (sharedCaption) setTranscript(sharedCaption);
    } else if (kind === 'url') {
      setSource('url');
      setUrl(presetUrl);
    } else {
      setSource('paste');
      setPasteText(rawText);
    }
    setError('');
    setBlockedHelp(false);
    setLoading(true);
    const pending = kind === 'video' ? api.importVideo(presetUrl, sharedCaption) : kind === 'url' ? api.importUrl(presetUrl) : api.importPaste(rawText);
    pending
      .then((response) => {
        setResult(response);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch((err) => {
        const message = err.message || 'We could not read that recipe. Please try again.';
        setError(message);
        setBlockedHelp(/blocked|bookmarklet|HTTP 4\d\d/i.test(message));
      })
      .finally(() => setLoading(false));
  }, []);

  // Ctrl+V a screenshot into the Photo tab.
  useEffect(() => {
    if (source !== 'photo') return undefined;
    const onPaste = async (event) => {
      if (loading || transcribing) return;
      const target = event.target;
      if (target && /^(INPUT|TEXTAREA)$/.test(target.tagName)) return;
      const items = event.clipboardData?.items || [];
      for (const item of items) {
        if (!item.type || !/^image\//i.test(item.type)) continue;
        const file = item.getAsFile();
        if (!file) continue;
        event.preventDefault();
        setError('');
        setPhotoName('Screenshot from clipboard');
        try {
          const dataUrl = await resizeImageFile(file, { maxSize: 2000, quality: 0.9 });
          setPhotoDataUrl(dataUrl);
          notify('Screenshot pasted. Press Extract recipe to read it.');
        } catch (err) {
          setError(err.message || 'Could not read that screenshot. Try another image.');
        }
        return;
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [source, loading, transcribing, notify]);

  // Bookmarklet and extension pages arrive in the hash: #page=<text>&url=<page link>.
  useEffect(() => {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#page=')) return;
    const hashParams = new URLSearchParams(hash.slice(1));
    const payload = hashParams.get('page') || '';
    const pageUrl = hashParams.get('url') || '';
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    let text = '';
    try {
      const binary = atob(decodeURIComponent(payload));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      text = new TextDecoder().decode(bytes);
    } catch {
      setError('The page text from the bookmarklet could not be read. Copy the recipe text and paste it instead.');
      return;
    }
    if (!text.trim()) {
      setError('The bookmarklet did not find any text on that page. Copy the recipe text and paste it instead.');
      return;
    }
    setSource('paste');
    setPasteText(text);
    setPasteUrl(pageUrl);
    setBookmarkNotice('Page received from your browser bookmarklet. We are pulling out the recipe now.');
    setLoading(true);
    setError('');
    api
      .importPaste(text, pageUrl)
      .then((response) => {
        setResult(response);
        setBookmarkNotice('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch((err) => {
        setError(err.message || 'We could not find a recipe in that page. Check the text, edit it, then press Extract recipe.');
      })
      .finally(() => setLoading(false));
  }, []);

  const switchSource = (next) => {
    if (loading || transcribing) return;
    setSource(next);
    setError('');
    setBlockedHelp(false);
    setSpeechError('');
  };

  const openPasteFallback = () => {
    setSource('paste');
    setError('');
    setBlockedHelp(false);
  };

  const discardDraft = () => {
    if (loading || transcribing) return;
    clearStoredDraft();
    removeEditorDraft();
    setSource('paste');
    setPasteText('');
    setPasteUrl('');
    setUrl('');
    setVideoUrl('');
    setTranscript('');
    setPhotoDataUrl('');
    setPhotoName('');
    setResult(null);
    setQueue([]);
    setActiveQueueUrl('');
    setError('');
    setSpeechError('');
    setBlockedHelp(false);
    setBookmarkNotice('');
    setDraftRestored(false);
  };

  const fillExample = async () => {
    if (loading || transcribing) return;
    setError('');
    if (source === 'paste') {
      setPasteText(SAMPLE_PASTE);
      setPasteUrl('');
    } else if (source === 'url') {
      setUrl(SAMPLE_URL);
    } else if (source === 'video') {
      setVideoUrl(SAMPLE_VIDEO);
      setTranscript('');
      setSpeechError('');
    } else {
      setLoading(true);
      try {
        const dataUrl = await fetchImageAsDataUrl(SAMPLE_PHOTO, { maxSize: 1800, quality: 0.9 });
        setPhotoDataUrl(dataUrl);
        setPhotoName('Example recipe card');
      } catch (err) {
        setError(err.message || 'Could not load the example photo.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handlePhotoFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setPhotoName(file.name || 'Photo from camera');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    try {
      if (isPdf) {
        if (file.size > 15 * 1024 * 1024) throw new Error('That PDF is too large. Choose one under 15 MB.');
        const dataUrl = await readFileDataUrl(file);
        if (!dataUrl.startsWith('data:application/pdf')) throw new Error('That file is not a PDF. Try another file.');
        setPhotoDataUrl(dataUrl);
      } else {
        const dataUrl = await resizeImageFile(file, { maxSize: 2000, quality: 0.9 });
        setPhotoDataUrl(dataUrl);
      }
    } catch (err) {
      setError(err.message || 'Could not open that file. Try another image or PDF.');
      setPhotoDataUrl('');
    } finally {
      if (event.target) event.target.value = '';
    }
  };

  const handlePasteClipboard = async () => {
    if (clipboardBusy) return;
    if (!navigator.clipboard?.readText) {
      setError('This browser cannot read the clipboard. Paste with Ctrl+V or tap and hold in the box.');
      return;
    }
    setClipboardBusy(true);
    setError('');
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw new Error('The clipboard has no text. Copy a recipe first.');
      setPasteText(text);
      notify('Recipe text pasted. Press Extract recipe to read it.');
    } catch (err) {
      setError(err.message || 'Could not read the clipboard. Paste with Ctrl+V or tap and hold in the box.');
    } finally {
      setClipboardBusy(false);
    }
  };

  const handleSpeechFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSpeechError('');
    setError('');
    setTranscribing(true);
    try {
      const audio = await audioFileToPcmBase64(file);
      const { text } = await api.transcribeAudio(audio);
      const clean = String(text || '').trim();
      if (!clean) {
        throw new Error('We did not hear clear words in that clip. Try a clearer or shorter clip, or paste the recipe text.');
      }
      setTranscript((previous) => [previous.trim(), clean].filter(Boolean).join('\n\n'));
      notify('Speech turned into text. Check the words, then extract the recipe.');
    } catch (err) {
      setSpeechError(err.message || 'Could not turn that clip into text. Paste the recipe text instead.');
    } finally {
      setTranscribing(false);
      if (speechInputRef.current) speechInputRef.current.value = '';
    }
  };

  // Reads links one by one so each recipe gets its own review step.
  const runQueue = async (startItems, { onlyWaiting = false } = {}) => {
    setLoading(true);
    let current = startItems;
    for (let index = 0; index < current.length; index += 1) {
      if (onlyWaiting && current[index].status !== 'waiting') continue;
      current = current.map((item, i) => (i === index ? { ...item, status: 'reading', error: '' } : item));
      setQueue(current);
      try {
        const response = await api.importUrl(current[index].url);
        current = current.map((item, i) =>
          i === index ? { ...item, status: 'ready', result: response, error: '' } : item
        );
      } catch (err) {
        current = current.map((item, i) =>
          i === index
            ? { ...item, status: 'error', error: err.message || 'We could not read that recipe. Please try again.' }
            : item
        );
      }
      setQueue(current);
    }
    setLoading(false);
    return current;
  };

  const readLinksQueue = async (links) => {
    const items = links.map((link) => ({ url: link, status: 'waiting', result: null, error: '' }));
    setQueue(items);
    setActiveQueueUrl('');
    setBatchCookbook('');
    setNewCookbookTitle('');
    setResult(null);
    setError('');
    setBlockedHelp(false);
    setDraftRestored(false);
    await runQueue(items);
  };

  const continueQueue = async () => {
    if (loading) return;
    setError('');
    await runQueue(queue, { onlyWaiting: true });
  };

  const retryQueueItem = async (index) => {
    if (loading) return;
    const target = queue[index];
    if (!target) return;
    setLoading(true);
    let updated;
    try {
      const response = await api.importUrl(target.url);
      updated = { ...target, status: 'ready', result: response, error: '' };
    } catch (err) {
      updated = { ...target, status: 'error', error: err.message || 'We could not read that recipe. Please try again.' };
    }
    setQueue((previous) => previous.map((item, i) => (i === index ? updated : item)));
    setLoading(false);
  };

  const removeQueueItem = (index) => {
    if (loading) return;
    setQueue((previous) => previous.filter((_, i) => i !== index));
  };

  const reviewQueueItem = (item) => {
    if (!item?.result) return;
    setResult(item.result);
    setActiveQueueUrl(item.url);
    setError('');
    setBlockedHelp(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExtract = async (event) => {
    event.preventDefault();
    if (loading || transcribing) return;
    setError('');
    setBlockedHelp(false);
    if (source === 'url') {
      const links = parseLinks(url);
      if (!links.length) {
        setError('Paste a link to a recipe page first.');
        return;
      }
      if (links.length > 1) {
        await readLinksQueue(links);
        return;
      }
    }
    setLoading(true);
    try {
      let response;
      if (source === 'paste') {
        if (!pasteText.trim()) throw new Error('Paste a recipe first, or use “Try an example”.');
        response = await api.importPaste(pasteText, pasteUrl.trim());
      } else if (source === 'url') {
        response = await api.importUrl(parseLinks(url)[0]);
      } else if (source === 'video') {
        if (!videoUrl.trim()) throw new Error('Paste a video link first, or use “Try an example”.');
        response = await api.importVideo(videoUrl.trim(), transcript.trim());
      } else {
        if (!photoDataUrl) throw new Error('Choose a photo, screenshot or PDF first, or use “Try an example”.');
        response = photoDataUrl.startsWith('data:application/pdf') ? await api.importPdf(photoDataUrl) : await api.importPhoto(photoDataUrl);
      }
      setResult(response);
      setDraftRestored(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const message = err.message || 'We could not read that recipe. Please try again.';
      setError(message);
      setBlockedHelp(/blocked|bookmarklet|HTTP 4\d\d/i.test(message));
    } finally {
      setLoading(false);
    }
  };

  const resetImport = () => {
    if (loading || transcribing) return;
    removeEditorDraft();
    setResult(null);
    setActiveQueueUrl('');
    setError('');
    setBlockedHelp(false);
    setBookmarkNotice('');
  };

  const handleCopyBookmarklet = async () => {
    const ok = await copyText(bookmarkletHref);
    if (ok) {
      setBookmarkCopied(true);
      notify('Bookmark code copied. Save it as a bookmark in your browser.');
      window.setTimeout(() => setBookmarkCopied(false), 2200);
    } else {
      notify('Could not copy the bookmark code. Select the link and copy it manually.', 'error');
    }
  };

  const handleSave = async (payload, cookbookIds) => {
    const { recipe } = await api.createRecipe(payload);
    let allCookbookIds = [...cookbookIds];
    if (queue.length > 0 && batchCookbook) {
      if (batchCookbook === '__new__') {
        const title = newCookbookTitle.trim();
        if (!title) throw new Error('Give the new cookbook a name first, or pick another cookbook.');
        const { cookbook } = await api.createCookbook({
          title,
          description: 'Recipes from a list of imported links.',
          accent: '#c65f3c'
        });
        setBatchCookbook(cookbook.id);
        allCookbookIds = [...new Set([...allCookbookIds, cookbook.id])];
      } else {
        allCookbookIds = [...new Set([...allCookbookIds, batchCookbook])];
      }
    }
    if (allCookbookIds.length > 0) {
      await Promise.all(allCookbookIds.map((cookbookId) => api.addRecipeToCookbook(cookbookId, recipe.id)));
      await refresh();
      cookbookIds = allCookbookIds;
    } else {
      await refresh();
    }
    removeEditorDraft();
    const cookbookNote =
      cookbookIds.length > 0
        ? ` and ${cookbookIds.length} ${cookbookIds.length === 1 ? 'cookbook' : 'cookbooks'}`
        : '';
    if (queue.length > 0 && activeQueueUrl) {
      const remaining = queue.filter((item) => item.url !== activeQueueUrl);
      setQueue(remaining);
      setResult(null);
      setActiveQueueUrl('');
      if (remaining.length === 0) {
        clearStoredDraft();
        notify(`Saved to your kitchen${cookbookNote}. All links are done.`);
        navigate(`/recipes/${recipe.id}`);
      } else {
        notify(
          `Saved to your kitchen${cookbookNote}. ${remaining.length} ${remaining.length === 1 ? 'link is' : 'links are'} still to review.`
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    clearStoredDraft();
    notify(`Saved to your kitchen${cookbookNote}.`);
    navigate(`/recipes/${recipe.id}`);
  };

  const draftNote = draftRestored ? (
    <div className="import-draft-note" role="status">
      <Info size={16} aria-hidden="true" />
      <span>Your last import draft was kept on this device. Nothing is saved until you press “Save recipe”.</span>
      <button type="button" className="text-action" onClick={discardDraft} disabled={loading || transcribing}>
        Start over
      </button>
    </div>
  ) : null;

  if (result) {
    const duplicate = findDuplicateRecipe(data.recipes, result.draft);
    const inQueue = queue.length > 0 && Boolean(activeQueueUrl);
    return (
      <div className="page import-page">
        <div className="detail-topbar">
          <button type="button" className="back-link" onClick={resetImport}>
            <ChevronLeft size={17} aria-hidden="true" />
            {inQueue ? 'Back to link list' : 'Back to import options'}
          </button>
        </div>
        {draftNote}
        <div className="import-ready-banner" role="status">
          <span className="import-ready-icon" aria-hidden="true">
            <Check size={20} />
          </span>
          <div>
            <strong>Recipe ready to review</strong>
            <p>{result.notice}</p>
          </div>
        </div>
        {duplicate ? (
          <div className="import-ready-banner import-duplicate-banner" role="status">
            <span className="import-ready-icon" aria-hidden="true">
              <Info size={20} />
            </span>
            <div>
              <strong>You already saved this recipe: {duplicate.title}</strong>
              <p>Open your saved copy. You can still save another copy below if you want a changed version.</p>
              <Link className="btn btn-soft btn-sm" to={`/recipes/${duplicate.id}`}>Open saved recipe</Link>
            </div>
          </div>
        ) : null}
        <RecipeEditor
          key={result.draft.sourceUrl || result.draft.title}
          initial={result.draft}
          mode="create"
          submitLabel="Save recipe"
          cookbooks={data.cookbooks}
          settings={data.settings}
          showCookbooks
          draftKey={EDITOR_DRAFT_KEY}
          onSave={handleSave}
          onCancel={resetImport}
        />
      </div>
    );
  }

  if (queue.length > 0) {
    const readyCount = queue.filter((item) => item.status === 'ready').length;
    const errorCount = queue.filter((item) => item.status === 'error').length;
    const waitingCount = queue.filter((item) => item.status === 'waiting').length;
    return (
      <div className="page import-page">
        <div className="detail-topbar">
          <button
            type="button"
            className="back-link"
            onClick={() => {
              if (loading) return;
              setQueue([]);
              setError('');
            }}
            disabled={loading}
          >
            <ChevronLeft size={17} aria-hidden="true" />
            Back to import options
          </button>
        </div>
        {draftNote}
        <header className="page-heading import-heading">
          <div>
            <p className="eyebrow">Import several links</p>
            <h1>
              Your link list. <em>One at a time.</em>
            </h1>
            <p className="lede">
              mise reads each link and keeps the drafts here. Open one to review and save it, then come back to the rest.
            </p>
          </div>
          <span className="import-head-art" aria-hidden="true">
            <ListChecks size={22} />
          </span>
        </header>
        <div className="import-queue">
          <div className="import-queue-cookbook">
            <label className="field">
              <span className="field-label">Add saved recipes from this list to a cookbook</span>
              <select
                className="input select"
                value={batchCookbook}
                onChange={(event) => setBatchCookbook(event.target.value)}
                disabled={loading}
              >
                <option value="">No cookbook</option>
                {data.cookbooks.map((cookbook) => (
                  <option key={cookbook.id} value={cookbook.id}>
                    {cookbook.title}
                  </option>
                ))}
                <option value="__new__">New cookbook from these links…</option>
              </select>
              <span className="field-hint">
                Every recipe you save from this list goes into the cookbook you pick.
              </span>
            </label>
            {batchCookbook === '__new__' ? (
              <label className="field">
                <span className="field-label">New cookbook name</span>
                <input
                  className="input"
                  value={newCookbookTitle}
                  onChange={(event) => setNewCookbookTitle(event.target.value)}
                  placeholder="Weeknight dinners"
                  maxLength={80}
                />
              </label>
            ) : null}
          </div>
          <div className="results-bar">
            <p>
              <strong>{queue.length}</strong> {queue.length === 1 ? 'link' : 'links'} · <strong>{readyCount}</strong> ready
              {errorCount > 0 ? (
                <>
                  {' '}· <strong>{errorCount}</strong> with a problem
                </>
              ) : null}
              {waitingCount > 0 ? (
                <>
                  {' '}· <strong>{waitingCount}</strong> waiting
                </>
              ) : null}
            </p>
            {waitingCount > 0 && !loading ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={continueQueue}>
                <Play size={14} aria-hidden="true" />
                Read waiting links
              </button>
            ) : null}
          </div>
          <ol className="import-queue-list">
            {queue.map((item, index) => (
              <li key={`${item.url}-${index}`} className={`import-queue-item is-${item.status}`}>
                <span className="import-queue-num" aria-hidden="true">{index + 1}</span>
                <div className="import-queue-main">
                  <strong className="import-queue-url">{item.url}</strong>
                  {item.status === 'reading' ? (
                    <span className="field-hint import-queue-status">
                      <LoaderCircle size={14} className="spin" aria-hidden="true" />
                      Reading the recipe…
                    </span>
                  ) : null}
                  {item.status === 'waiting' ? (
                    <span className="field-hint import-queue-status">Waiting to be read.</span>
                  ) : null}
                  {item.status === 'ready' && item.result ? (
                    <span className="field-hint import-queue-status">
                      Recipe ready: {item.result.draft?.title || 'draft ready'} · {item.result.draft?.ingredients?.length || 0}{' '}
                      ingredients · {item.result.draft?.steps?.length || 0} steps
                    </span>
                  ) : null}
                  {item.status === 'error' ? (
                    <span className="form-error import-queue-error" role="alert">{item.error}</span>
                  ) : null}
                </div>
                <div className="import-queue-actions">
                  {item.status === 'ready' ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => reviewQueueItem(item)}>
                      Review recipe
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  ) : null}
                  {item.status === 'error' ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => retryQueueItem(index)}
                        disabled={loading}
                      >
                        Try again
                      </button>
                      <Link className="btn btn-soft btn-sm" to={`/import?url=${encodeURIComponent(item.url)}`}>
                        Open in Import page
                      </Link>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className="text-action remove-action"
                    onClick={() => removeQueueItem(index)}
                    disabled={loading}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <div className="page import-page">
      <header className="page-heading import-heading">
        <div>
          <p className="eyebrow">Import a recipe</p>
          <h1>
            Bring any recipe <em>home.</em>
          </h1>
          <p className="lede">
            Paste it, link it, pull it from a cooking video, or snap a photo. We will sort out the ingredients, method and cookware so you can make it yours.
          </p>
        </div>
        <span className="import-head-art" aria-hidden="true">
          <Sparkles size={22} />
        </span>
      </header>

      <div className="import-tabs" role="tablist" aria-label="Recipe source">
        {SOURCES.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={source === item.key}
              className={`import-tab ${source === item.key ? 'is-active' : ''}`}
              style={{ '--tab-color': item.color, '--tab-soft': item.soft }}
              onClick={() => switchSource(item.key)}
              disabled={loading || transcribing}
            >
              <span className="import-tab-icon">
                <Icon size={21} aria-hidden="true" />
              </span>
              <span className="import-tab-text">
                <strong>{item.label}</strong>
                <span>{item.blurb}</span>
              </span>
              <ArrowRight size={17} className="import-tab-arrow" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {bookmarkNotice ? (
        <div className="import-bookmarklet-note" role="status">
          <LoaderCircle size={16} className="spin" aria-hidden="true" />
          {bookmarkNotice}
        </div>
      ) : null}

      {draftNote}

      <div className="bookmarklet-strip" ref={bookmarkletRef}>
        <div className="bookmarklet-copy">
          <span className="bookmarklet-icon" aria-hidden="true"><Bookmark size={18} /></span>
          <div>
            <strong>Does a site block automatic reading?</strong>
            <span>Drag this button to your bookmarks bar. On any recipe page, click it to send the page text here.</span>
          </div>
        </div>
        <div className="bookmarklet-actions">
          <a
            className="btn btn-dark btn-sm bookmarklet-link"
            href={bookmarkletHref}
            draggable="true"
            title="Drag me to your bookmarks bar"
            onClick={(event) => {
              event.preventDefault();
              notify('Drag this button to your bookmarks bar, or copy the code and save it as a bookmark.');
            }}
          >
            Send page to mise
          </a>
          <button type="button" className="btn btn-soft btn-sm" onClick={handleCopyBookmarklet}>
            {bookmarkCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {bookmarkCopied ? 'Copied' : 'Copy bookmark code'}
          </button>
        </div>
      </div>

      <div className="import-layout">
        <form className="import-panel" onSubmit={handleExtract} noValidate>
          <div className="import-panel-head">
            <p className="eyebrow">{SOURCES.find((item) => item.key === source)?.label}</p>
            <h2>{help.title}</h2>
          </div>

          {source === 'paste' ? (
            <>
              <div className="field">
                <div className="field-top-row">
                  <label className="field-label" htmlFor="import-paste-text">Recipe text</label>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={handlePasteClipboard}
                    disabled={loading || transcribing || clipboardBusy}
                  >
                    <ClipboardPaste size={15} aria-hidden="true" />
                    {clipboardBusy ? 'Reading clipboard…' : 'Paste from clipboard'}
                  </button>
                </div>
                <textarea
                  id="import-paste-text"
                  className="input textarea import-textarea"
                  rows={14}
                  value={pasteText}
                  onChange={(event) => setPasteText(event.target.value)}
                  placeholder={'Paste your recipe here…\n\nIngredients\n2 cups flour\n…\n\nInstructions\n1. Mix…\n2. Bake…'}
                />
              </div>
              <label className="field">
                <span className="field-label">Page link <em>optional</em></span>
                <input
                  className="input"
                  type="url"
                  value={pasteUrl}
                  onChange={(event) => setPasteUrl(event.target.value)}
                  placeholder="https://example.com/the-recipe"
                  autoComplete="off"
                />
                <span className="field-hint">
                  Keep the link with the recipe so you can find the page again. The bookmarklet and browser extension fill this in for you.
                </span>
              </label>
            </>
          ) : null}

          {source === 'url' ? (
            <label className="field">
              <span className="field-label">Recipe page links</span>
              <textarea
                className="input textarea import-urls"
                rows={3}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder={'https://example.com/best-pancakes\nhttps://example.com/carrot-cake'}
                autoComplete="off"
                spellCheck={false}
              />
              <span className="field-hint">
                One link works best. Add more links, one per line, to read them one by one and review each recipe before you save it. If a site blocks us, the bookmarklet above reads the page from your browser instead. Need an idea? <Link to="/find" className="find-link">Find recipes on the web</Link>.
              </span>
            </label>
          ) : null}

          {source === 'video' ? (
            <>
              <label className="field">
                <span className="field-label">Video link</span>
                <div className="input-with-icon">
                  <Play size={18} aria-hidden="true" />
                  <input
                    className="input"
                    type="url"
                    value={videoUrl}
                    onChange={(event) => setVideoUrl(event.target.value)}
                    placeholder="https://www.youtube.com/watch?v=…"
                    autoComplete="off"
                  />
                </div>
                <span className="field-hint">
                  YouTube and Vimeo links work best. Public Instagram posts, reels and Instagram share links also work: we read the caption and photo. For a private Instagram post, paste its caption in the box below.
                </span>
              </label>

              <div className="speech-import">
                <div className="speech-import-head">
                  <span className="speech-icon" aria-hidden="true"><Mic size={18} /></span>
                  <div>
                    <strong>Turn speech into text</strong>
                    <p>No written recipe? Upload a video or audio clip up to 3 minutes. We transcribe the speech here on the server. MP3, WAV, M4A, WebM and MP4 work.</p>
                  </div>
                </div>
                <label
                  htmlFor="speech-import-file"
                  className={`btn btn-soft btn-sm ${transcribing ? 'is-disabled' : ''}`}
                >
                  {transcribing ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                  {transcribing ? 'Listening to the clip…' : 'Upload audio or video'}
                </label>
                <input
                  ref={speechInputRef}
                  id="speech-import-file"
                  type="file"
                  accept="audio/*,video/mp4,video/webm,video/quicktime,video/ogg"
                  className="sr-only"
                  onChange={handleSpeechFile}
                  disabled={transcribing || loading}
                />
                {speechError ? <p className="form-error" role="alert">{speechError}</p> : null}
              </div>

              <label className="field">
                <span className="field-label">Video description, transcript or Instagram caption <em>optional</em></span>
                <textarea
                  className="input textarea"
                  rows={7}
                  value={transcript}
                  onChange={(event) => setTranscript(event.target.value)}
                  placeholder="If the recipe is not listed on the page, paste it here — or upload the video’s audio above and the words will land here. For a private Instagram post, paste the caption here. One ingredient or step per line works best."
                />
                <span className="field-hint">
                  This is used together with the link, so you can add speech, a private Instagram caption, or missing recipe text before extracting.
                </span>
              </label>
            </>
          ) : null}

          {source === 'photo' ? (
            <div className="photo-import">
              <div className={`photo-drop ${photoDataUrl ? 'has-image' : ''}`}>
                {photoDataUrl ? (
                  photoDataUrl.startsWith('data:application/pdf') ? (
                    <span className="photo-drop-art" aria-hidden="true"><FileText size={32} /></span>
                  ) : (
                    <img src={photoDataUrl} alt="Recipe photo to read" />
                  )
                ) : (
                  <span className="photo-drop-art" aria-hidden="true"><Camera size={32} /></span>
                )}
              </div>
              <div className="photo-import-side">
                <div className="photo-import-actions">
                  <label htmlFor="photo-import-file" className={`btn btn-primary ${loading ? 'is-disabled' : ''}`}>
                    {photoDataUrl?.startsWith('data:application/pdf') ? <FileText size={17} aria-hidden="true" /> : <Camera size={17} aria-hidden="true" />}
                    {photoDataUrl ? 'Choose another file' : 'Choose a photo, screenshot or PDF'}
                  </label>
                  <input
                    id="photo-import-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf"
                    className="sr-only"
                    onChange={handlePhotoFile}
                    disabled={loading}
                  />
                  <label htmlFor="photo-import-camera" className={`btn btn-soft ${loading ? 'is-disabled' : ''}`}>
                    <Camera size={17} aria-hidden="true" />
                    Take a photo
                  </label>
                  <input
                    id="photo-import-camera"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={handlePhotoFile}
                    disabled={loading}
                  />
                </div>
                <p className="field-hint">
                  {photoName ? `Selected: ${photoName}. ` : ''}
                  Use a bright, sharp photo, a screenshot or a PDF with the full recipe in view. On a phone, press “Take a photo”. On a computer you can also press Ctrl+V to paste a screenshot here.
                </p>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="form-error-banner" role="alert">
              {error}
            </div>
          ) : null}

          {blockedHelp ? (
            <div className="import-blocked-help" role="note">
              <strong>That site blocked automatic reading.</strong>
              <p>mise also tried an archived copy and a plain-text reader copy. If neither had the recipe, use one of these:</p>
              <ol>
                <li>Drag the “Send page to mise” button above to your bookmarks bar. Open the recipe page, then click the bookmark. The page text comes straight here.</li>
                <li>Or select the recipe text on the page, copy it, then paste it into the Paste text tab.</li>
              </ol>
              <div className="import-blocked-actions">
                <button type="button" className="btn btn-soft btn-sm" onClick={openPasteFallback}>
                  <ClipboardPaste size={15} aria-hidden="true" />
                  Open Paste text tab
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => bookmarkletRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                >
                  <Bookmark size={15} aria-hidden="true" />
                  Show the bookmark button
                </button>
              </div>
            </div>
          ) : null}

          <div className="import-panel-actions">
            <button type="submit" className="btn btn-primary btn-lg" disabled={loading || transcribing}>
              {loading ? (
                <>
                  <LoaderCircle size={19} className="spin" aria-hidden="true" />
                  {source === 'photo' ? 'Reading the photo…' : source === 'url' && parseLinks(url).length > 1 ? 'Reading the links…' : 'Reading the recipe…'}
                </>
              ) : (
                <>
                  <Sparkles size={18} aria-hidden="true" />
                  {source === 'url' && parseLinks(url).length > 1 ? 'Extract all recipes' : 'Extract recipe'}
                </>
              )}
            </button>
            <button type="button" className="text-action" onClick={fillExample} disabled={loading || transcribing}>
              Try an example
            </button>
          </div>
        </form>

        <aside className="import-aside">
          <div className="import-aside-art" aria-hidden="true">
            <span className="art-sheet back" />
            <span className="art-sheet mid" />
            <span className="art-sheet front">
              <Sparkles size={24} />
              <i />
              <i />
              <i />
            </span>
          </div>
          <p className="eyebrow">How it works</p>
          <h2>{help.title}</h2>
          <ol className="import-steps">
            {help.steps.map((step, index) => (
              <li key={index}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
          <div className="import-tip">
            <Info size={17} aria-hidden="true" />
            <p>{help.tip}</p>
          </div>
          <div className="import-check-list">
            <ListChecks size={17} aria-hidden="true" />
            <span>Nothing is saved until you press “Save recipe”. Drafts stay on this device until you save or start over.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
