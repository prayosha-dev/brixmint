# Brixmint: first version

AI studio for WordPress / Elementor developers. A client brief goes in, and Brixmint gives you two premium homepage design directions, a live editor and a native Elementor template that the client can edit.

Everything runs on your own PC. Projects are saved in the `data` folder next to this file.

## 0. Install from GitHub (any Windows PC or Mac)

1. Install **Node.js** (LTS) from https://nodejs.org and **Git** from https://git-scm.com. Both are free; you only do this once.
2. Open a terminal (Windows: PowerShell) in the folder where Brixmint should live, for example Documents, and run:
   ```
   git clone https://github.com/prayosha-dev/brixmint.git
   ```
3. Open the new `brixmint` folder and double-click **`Brixmint.vbs`** (Mac: `Brixmint.command`). The first start installs and builds everything (1–2 minutes), then puts a **Brixmint** icon on the Desktop and in the Start Menu.
4. Open **Settings** and add your AI keys. Keys and projects are stored only on that computer (the `data` folder) and are never uploaded to GitHub.

**Updating:** double-click **`Update Brixmint.bat`**. It stops Brixmint, downloads the newest version, rebuilds and opens it again. Your projects and keys stay as they are.

**Moving projects to another computer:** copy the `data\projects` folder from the old Brixmint folder into the new one (do not copy `data\settings.json` if you want to keep the keys separate per computer).

## 1. Start it

1. Install **Node.js** (LTS) from https://nodejs.org. You only need to do this once.

**Windows**

2. Double-click **`Brixmint.vbs`** once (or the **Brixmint** icon next to this folder). No window, no questions: it adds a **Brixmint** icon to your Desktop, the Start Menu and the `Downloads\Brixmint` folder, and opens the app.
3. From then on, open **Brixmint** from the Desktop or the Start Menu like any other app.
   - A real `Brixmint.exe` is not included: Windows Smart App Control blocks new unsigned programs, and signing one costs money.
   - Brixmint opens in its own window (Microsoft Edge app mode, or Chrome if Edge is missing), with no tabs or address bar.
   - The first start installs the parts it needs and builds the app (1–2 minutes, in a progress window).
   - After that, the server runs quietly in the background. Closing the Brixmint window does not stop it, so the next start is instant.
4. To stop the background server, double-click **`Stop Brixmint.bat`**.

`Start Brixmint.bat` still works if you prefer a black window with the server log (close that window to stop Brixmint).

**Mac**

2. Double-click **`Brixmint.command`**. If macOS says it can't be opened, run `chmod +x Brixmint.command` once in Terminal (in the Brixmint folder), then right-click the file → **Open**.
3. Brixmint opens in its own Chrome or Edge app window (or your default browser). To stop it: `lsof -ti tcp:5178 | xargs kill`.

**Optional: install it as an app.** With Brixmint open in Edge or Chrome, choose **Install Brixmint** (the install icon in the address bar, or menu → Apps / Cast, save and share → Install). You get a Brixmint app in the Start Menu, Dock or Launchpad. The server still has to be running, so start it with the Brixmint shortcut or `Brixmint.command` first.

## 2. Connect the AI (one time)

**Best quality: Claude (paid per use).** Settings → Claude: create a key at https://platform.claude.com (add credit under Billing), paste it, choose Opus 5.5 (best) or Sonnet 5.5 (about half the price) and click **Save & test**. With a Claude key, Claude writes the copy, picks the directions, reads your reference images and handles chat edits; Gemini and OpenRouter stay as free backups. Rough cost on Opus: about US$1–3 per full site and 10–30 cents per chat edit. This is billed separately from a claude.ai subscription.

**Free: Google Gemini's free tier.** No card is needed.

1. Go to https://aistudio.google.com/apikey and sign in with a Google account.
2. Click **Create API key** and copy it.
3. In Brixmint, open **Settings** (bottom left), paste the key and click **Save & test**.
4. Optional backup: create a free key at https://openrouter.ai/keys and paste it in the OpenRouter field. Brixmint uses it only when Gemini's daily limit runs out.

Your keys are stored only on this PC (`data/settings.json`). Never share that file.

**About the free limits:**
- Gemini's free daily quota depends on the model; you can see yours in AI Studio.
- One full project needs about **2 AI requests** (brief + 3 directions), plus **1 per chat edit**.
- Style changes, text edits and Elementor export use **no AI requests**.
- Google may use free-tier prompts to improve its products, so don't paste anything confidential.

## 3. Workflow

| Step | What you do |
|---|---|
| **Client** | Fill in the client form, choose Elementor Pro or Free, and drop in the logo, photos and PDF/DOCX files. Mark which image is the logo. Click **Analyse with AI**. (Or click **Use demo content** to try everything without a key.) |
| **Brief** | Check the brief, the facts it found and the missing information. Then click **Create 2 design directions**. |
| **2 Directions** | Compare the two live previews and click **Use this design** on the one you like. |
| **Design** | Click a section to select it. **Double-click any text to edit it** in place. Ask the AI chat for changes (a request about one section changes only that section). The **Sections** tab has, for the selected section: its own background/heading/text colours, background image with overlay, **Find photos**, **Elementor AI prompt** and **HTML widget code**. The **Style** tab has colours, fonts, corners, buttons, motion, hero layout, light/dark theme and **Fill empty image spots**. **Undo** is at the top. Switch between desktop, tablet and mobile. |
| **Export** | Download the Elementor ZIP, copy the SEO title and description, and copy the client review message (or open it in WhatsApp). |

## 4. Import into Elementor

1. Unzip the download.
2. WordPress → **Media → Add New**: upload everything in the `images` folder.
   - In Export, type that month's upload address in **Image address**, e.g. `https://clientsite.com/wp-content/uploads/2026/12`. Elementor then copies the images in automatically on import.
3. WordPress → **Templates → Saved Templates → Import Templates**: choose the `.json` file.
4. Create or open a page → **Edit with Elementor** → folder icon → **My Templates** → **Insert**.
5. Paste the SEO title and description into Yoast or Rank Math.

**Pro mode** uses Price Table, Testimonial Carousel and Nav Menu. **Free mode** uses only free Elementor widgets, so it works on any site. The GSAP motion and hover effects come inside a small HTML widget at the bottom of the page. Delete that widget if you don't want the motion.

### Site kit: custom Elementor widgets (plugin)

Export → **Download site kit** gives a ZIP with:
- `brixmint-<site>.zip`: a WordPress plugin. Install it with **Plugins → Add New → Upload Plugin**. It adds an Elementor panel group "Brixmint · <site>" with one widget per section, plus Header and Footer. Every text, image, link, list and section colour is a normal Elementor control. It uses the same design and GSAP motion, and the images are inside the plugin. It works with free Elementor and Elementor Pro.
- `elementor-page.json`: a template that places the widgets in order (Templates → Import).
- `acf-field-groups.json` (only with ACF chosen): the same fields as JSON, for sites without the plugin.

### ACF and ACF Pro

Choose **Custom fields (ACF)** in Export:
- **ACF (free)**: one field group on the homepage with a tab per section. Lists become numbered rows (leave a row empty to hide it). Header and footer fields are on the homepage too.
- **ACF Pro**: lists become repeaters, and header and footer fields go on a new "Site settings" admin page.
- **Site kit widgets** read the ACF fields (Content source: ACF). An empty field falls back to the widget text.
- **Elementor template (Elementor Pro)**: texts, links and images are connected with Dynamic Tags, and each tag falls back to the design's text until the field is filled. In ACF Pro mode, lists stay plain text in this template, because Elementor's ACF tags cannot read repeater rows; the site kit widgets can.

## 5. Photos, skills and per-section tools

- **Automatic photos**: the AI writes a search phrase for each section and Brixmint downloads a matching photo into the project, so it is exported like an upload. Add a free **Pexels** (best) or **Pixabay** key in Settings. Without a key it uses public-domain photos from Openverse and only when they really match. **AI images** mode uses a free Pollinations key.
- **Skills**: Settings → Skills. Install from a GitHub link (file, or a folder with `SKILL.md`) or paste text. This guides the AI, it does not retrain it.
  - Brixmint re-reads every skill from its link about once a week by itself; **Update skills** checks now. Pasted skills stay as they are.
  - Each skill has switches for the AI steps that receive it: **Brief** (page copy), **Directions** (fonts, colours, layout choices), **Pages** and **Chat**. New skills get a sensible guess (copy rules → Brief/Pages/Chat, visual rules → Directions/Chat).
  - Code examples, headers and links to other files are left out before sending (Brixmint's AI writes no code), so more of the rules fit. Each step sends up to 64,000 characters of skills: short skills go whole, long ones share the rest fairly. Settings shows how much of each long skill is sent.
  - Installed: frontend-design (Anthropic), taste-skill (main file + copy tells), impeccable (craft floor, typeset, colorize, layout), Emil Kowalski (design engineering, choreograph), and **Avoid AI design tells**: Brixmint's own version of the impeccable.style slop list, kept in `skills/avoid-ai-tells.md`.
  - After the AI writes the page, at most 3 section labels are kept (2 on inner pages), and labels that only repeat their heading are dropped.
- **Elementor AI prompt**: copies a detailed prompt (layout, colours, fonts, exact text, motion, responsive rules) to rebuild a complex section with Elementor AI.
- **HTML widget code**: copies the section as one block of HTML + scoped CSS + GSAP for Elementor's HTML widget (Free and Pro). Set the image address in Export first.
- **Logo**: a JPG/PNG logo with a plain background is cleaned automatically (background removed, trimmed). On dark headers and footers it is shown in white.

### Inner and legal pages

- In the Design screen, the row above the preview lists the pages. **Add pages** offers About, Services, Contact, Privacy Policy, Terms & Conditions and the pages from the brief; you can also type others (e.g. Gallery, Team).
- The AI writes About, Services, Contact and any other page in the homepage's voice, using only real facts. If the AI is not available, simple pages are built from the homepage content.
- **Privacy Policy and Terms** come from a template filled with the client's name, contact details, services and location. The law named in them follows the client's country (Australia, UK, EU, India, USA, Canada, New Zealand), with an extra health-data part for clinics. They are a starting point, **not legal advice**: have them checked.
- Each page has its own SEO title and description. The menu links to the new pages, with Contact last. AI chat changes only the page that is open.
- Exports include every page: one Elementor JSON per page, one widget template per page in the site kit (with ACF fields per page), and a folder per page in the HTML ZIP. On Elementor Pro the Contact page gets a real form widget; with the site kit, paste a form shortcode (Contact Form 7, WPForms, Fluent Forms) into the contact widget.

### Premium layouts and type (Design → Style)

- **Heading weight** (300–800): 300–400 gives light editorial headings (best with serif fonts like Fraunces or Newsreader). Fonts that only come in one weight always use 400.
- **Labels above headings**: Plain, Pill, Caps (tracked uppercase) or None. **Highlighted words** in the hero headline: None, Italic, Colour or Underline.
- **Hero layout → Centred**: a large centred headline on the brand colour with the product rising underneath. For software with no real screenshot, tick "Draw an app-screen mockup": it is drawn from the site's own content (services, steps, figures from the hero badges). An uploaded screenshot is used instead when the box is off.
- **Services / features layout → Bento**: one large dark tile plus smaller ones (needs 4+ items).
- **Motion**: the hero plays one planned entrance (label, headline word by word, text, buttons, then the media). Further down, headings arrive once; cards and words only move on "Bold". All motion is off for visitors who ask their system for reduced motion.
- New directions choose these options themselves. Projects made earlier keep their look until you change these settings.
- The drawn mockup is fixed at export time: if the client edits the services in WordPress, export again to update it.
- **Card surface → Glass**: frosted translucent cards and panels over a soft wash of the brand colours (best on dark themes). Works in the preview, both Elementor exports and the site kit. Directions choose it when your references use glass.
- **Hero background video** (Cinema, Full and Card heroes): paste an `https://…mp4` link in Style, or let the AI pick a stock video: with a free Pexels key in Settings, Brixmint finds one from the hero's video search words. In Elementor it becomes a native background video with the photo as fallback. Hidden for visitors who ask for reduced motion.

### Reference images and sites

- Upload screenshots you like (Client step → files, marked as design reference) and list reference sites in **Reference sites**.
- Brixmint opens each reference site (up to 3), reads its real CSS and tells the AI the fonts, colours, background colours, corner radius and traits it found (glass blur, video, gradients, tight headings, GSAP or WebGL effects). Reference images are sent to the AI as pictures.
- Direction 1 follows the references closely (re-tuned to the client's brand colour); Direction 2 may reinterpret them. The owner's own notes still win: fonts or colours named in the brief come first. Text, logos and images from references are never copied.

### Deleting projects

Deleting a project moves it to `data\trash` inside the Brixmint folder (the newest 20 are kept). To restore one, move its folder back into `data\projects` and remove the `--deleted-…` part of the folder name.

## 6. Not in this version (planned next)

- GitHub connection (save projects and skills to a repo)
- Team login with OTP and access from anywhere
- Automatic push to a WordPress staging site, and SEO straight into Yoast / Rank Math
- Signed Windows installer and a Mac app bundle

## Troubleshooting

- **"Daily limit reached"**: Wait until tomorrow, or add an OpenRouter key in Settings.
- **Port already in use**: Brixmint is already running in another window. Use that one, or close it first.
- **Blank page**: Close the black window and start `Start Brixmint.bat` again.
- **For developers**: `npm run dev` rebuilds the app on every change. `npm run typecheck` checks the code.
