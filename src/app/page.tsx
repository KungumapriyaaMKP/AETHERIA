'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';
import ReactMarkdown from 'react-markdown';

export default function Home() {
  const [messages, setMessages] = useState<{role: 'user' | 'ai', content: string}[]>([
    { role: 'ai', content: 'Hello! I am Aetheria. I have access to your private vault. How can I help today?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const session = localStorage.getItem('currentUser');
    if (!session) {
      router.push('/login');
    } else {
      setUser(JSON.parse(session));
      const savedHistory = JSON.parse(localStorage.getItem('chat_history') || '[]');
      setHistory(savedHistory.filter((h: any) => h.user === JSON.parse(session).email));
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveToHistory = (msgs: any[]) => {
    const savedHistory = JSON.parse(localStorage.getItem('chat_history') || '[]');
    const newEntry = {
      id: Date.now(),
      user: user.email,
      title: input.slice(0, 30) || 'New Conversation',
      messages: msgs,
      date: new Date().toLocaleString()
    };
    const updated = [newEntry, ...savedHistory];
    localStorage.setItem('chat_history', JSON.stringify(updated));
    setHistory(updated.filter((h: any) => h.user === user.email));
  };

  const sendMessage = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg = input;
    const newMessages = [...messages, { role: 'user', content: userMsg }, { role: 'ai', content: '' }];
    setMessages(newMessages as any);
    setInput('');
    setIsTyping(true);

    try {
      const formData = new FormData();
      formData.append('message', userMsg);
      const res = await fetch('http://localhost:8000/chat', { method: 'POST', body: formData });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let fullAIContent = '';
      
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        fullAIContent += chunk;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          return [...prev.slice(0, -1), { role: 'ai', content: last.content + chunk }];
        });
      }
      
      // Save to history after AI finishes
      saveToHistory([...newMessages.slice(0, -1), { role: 'ai', content: fullAIContent }]);
      
    } catch (err) {
      setMessages(prev => [...prev.slice(0, -1), { role: 'ai', content: 'Connection timed out.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('http://localhost:8000/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      
      if (data.status === 'processed') {
        setMessages(prev => [
          ...prev, 
          { role: 'user', content: `Uploaded document: ${file.name}` },
          { role: 'ai', content: `Successfully processed **${file.name}**. You can now ask questions about its content.` }
        ]);
      } else {
        setMessages(prev => [...prev, { role: 'ai', content: `Error: ${data.status}` }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'ai', content: 'Failed to upload document. Please ensure the backend is running.' }]);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLogout = () => {

    localStorage.removeItem('currentUser');
    router.push('/login');
  };

  const loadFromHistory = (item: any) => {
    setMessages(item.messages);
  };

  if (!user) return null;

  return (
    <div className={styles.container}>
      <aside className={styles.sidebar}>
        <button className={styles.newChatBtn} onClick={() => setMessages([{ role: 'ai', content: 'New session started.' }])}>
          + New Chat
        </button>
        
        <div className={styles.historySection}>
          <div className={styles.historyLabel}>Your History</div>
          <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            {history.map(item => (
              <div key={item.id} className={styles.actionBtn} style={{ fontSize: '0.8rem', padding: '0.5rem' }} onClick={() => loadFromHistory(item)}>
                {item.title}...
              </div>
            ))}
          </div>
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.userProfile}>
            <div className={styles.userLogo}>{user.email[0].toUpperCase()}</div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.7rem' }}>{user.email}</span>
              <span onClick={handleLogout} style={{ fontSize: '0.6rem', color: 'var(--accent)', cursor: 'pointer' }}>Logout</span>
            </div>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <div className={styles.chatViewport}>
          <div className={styles.contentWrapper}>
            {messages.map((msg, idx) => (
              <div key={idx} className={styles.messageRow}>
                <div className={styles.messageContent}>
                  <div className={styles.rowAvatar}>
                    {msg.role === 'ai' ? <div className={styles.aiLogo}>A</div> : <div className={styles.userLogo}>{user.email[0].toUpperCase()}</div>}
                  </div>
                  <div className={styles.textContainer}>
                    <div className={styles.senderName}>{msg.role === 'ai' ? 'Aetheria' : 'You'}</div>
                    <div className={styles.markdownContent}>
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className={styles.inputArea}>
          <div className={styles.inputWrapper}>
            <input 
              type="file" 
              hidden 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept=".pdf,.png,.jpg,.jpeg,.txt"
            />
            <button 
              className={styles.uploadBtn} 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              title="Upload Document"
            >
              {isUploading ? (
                <div className={styles.uploadSpinner} />
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              )}
            </button>
            <textarea
              className={styles.textarea}
              placeholder="Query the local knowledge base..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            />
            <button className={styles.sendIcon} onClick={sendMessage} disabled={isTyping}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
