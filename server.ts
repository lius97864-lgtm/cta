import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import axios from 'axios';
import * as cheerio from 'cheerio';

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';

const execPromise = promisify(exec);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper to clean VTT content
  function cleanVtt(vttText: string): string {
    return vttText
      .replace(/^WEBVTT[\s\S]*?\n\n/g, '') // Remove header
      .replace(/\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}.*\n/g, '') // Remove timestamps
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/\n{2,}/g, '\n') // Remove extra empty lines
      .split('\n')
      .map(line => line.trim())
      .filter((line, index, self) => line !== '' && self.indexOf(line) === index) // Unique lines only
      .join(' ');
  }

  // API Route to fetch YouTube Metadata
  app.post('/api/youtube-metadata', async (req, res) => {
    const { url } = req.body;
    if (!url || (!url.includes('youtube.com') && !url.includes('youtu.be'))) {
      return res.status(400).json({ error: 'Invalid YouTube URL' });
    }

    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        }
      });
      const $ = cheerio.load(response.data);
      const title = $('meta[property="og:title"]').attr('content') || $('title').text();
      const description = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '';
      const keywords = $('meta[name="keywords"]').attr('content') || '';

      res.json({
        title: title.replace(' - YouTube', '').trim(),
        description: description.trim(),
        keywords: keywords.trim(),
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch video information.' });
    }
  });

  // API Route to fetch Transcript using yt-dlp
  app.post('/api/youtube-transcript', async (req, res) => {
    const { url } = req.body;
    const tempFileId = `transcript_${Date.now()}`;
    const outputPath = path.join(process.cwd(), tempFileId);

    try {
      // Command to get subtitles:
      // --skip-download: don't get video
      // --write-subs: prefer manual
      // --write-auto-subs: fallback to auto
      // --sub-lang: any language
      // --sub-format: vtt
      const command = `yt-dlp --skip-download --write-subs --write-auto-subs --sub-format vtt --output "${outputPath}" "${url}"`;
      
      await execPromise(command);

      // yt-dlp saves as [filename].[lang].vtt
      const files = fs.readdirSync(process.cwd());
      const vttFile = files.find(f => f.startsWith(tempFileId) && f.endsWith('.vtt'));

      if (!vttFile) {
        return res.json({ transcript: '', message: 'No subtitles found for this video.' });
      }

      const vttContent = fs.readFileSync(path.join(process.cwd(), vttFile), 'utf-8');
      const cleanText = cleanVtt(vttContent);

      // Cleanup files
      fs.unlinkSync(path.join(process.cwd(), vttFile));

      res.json({ transcript: cleanText.substring(0, 10000) }); // Limit to 10k chars for prompt safety
    } catch (error) {
      console.error('yt-dlp error:', error);
      res.json({ transcript: '', error: 'Failed to extract transcript' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
