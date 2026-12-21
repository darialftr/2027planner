# Activarea Coach-ului AI

Plannerul este găzduit pe GitHub Pages, deci cheia Gemini nu trebuie pusă în index.html.
Fișierul cloudflare/coach-worker.js este backend-ul care păstrează cheia pe server.

## 1. Creează cheia Gemini gratuit
1. Deschide https://aistudio.google.com/apikey și autentifică-te.
2. Creează o cheie API nouă.
3. Lasă proiectul pe Free Tier. Nu conecta un cont de facturare.
4. Nu trimite cheia în chat și nu o pune în GitHub.

## 2. Publică Worker-ul gratuit în Cloudflare
1. Intră în https://dash.cloudflare.com/ și creează un cont gratuit dacă nu ai deja.
2. Deschide Workers & Pages → Create → Create Worker.
3. Dă-i un nume, apoi alege Edit code.
4. Înlocuiește codul exemplu cu tot conținutul fișierului cloudflare/coach-worker.js din acest repository și apasă Deploy.
5. În Worker, deschide Settings → Variables and Secrets → Add → Secret.
6. Numele secretului: GEMINI_API_KEY; valoarea: cheia creată la pasul 1. Salvează și redeploy dacă ți se cere.

Cloudflare Workers Free include până la 100.000 de requesturi pe zi. Nu alege un plan Paid.

## 3. Conectează plannerul
După Deploy, Cloudflare îți va arăta o adresă de forma https://numele-tau.username.workers.dev.
Trimite-mi doar adresa Worker-ului, niciodată cheia API. O introduc în planner și verificăm Coach-ul.

## Confidențialitate
Mesajele trimise Coach-ului ajung la Google Gemini. Pe Free Tier, Google poate folosi prompturile și răspunsurile pentru îmbunătățirea produselor, conform condițiilor sale. Nu trimite parole, date bancare sau alte informații sensibile.
