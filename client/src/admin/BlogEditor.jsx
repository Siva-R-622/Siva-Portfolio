import { useState, useRef, useMemo } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { friendlyError, useAdminUI } from './ui';
import { uploadFile } from './helpers';
import { FaSpinner } from 'react-icons/fa';

export default function BlogEditor({ content, setContent }) {
    const { toast } = useAdminUI();
    const quillRef = useRef(null);
    const [uploading, setUploading] = useState(false);

    // Custom image handler for ReactQuill
    const imageHandler = () => {
        const input = document.createElement('input');
        input.setAttribute('type', 'file');
        input.setAttribute('accept', 'image/*');
        input.click();

        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;

            if (file.size > 2 * 1024 * 1024) {
                toast('That image is too big. The limit is 2 MB.', 'error');
                return;
            }

            setUploading(true);
            try {
                const { url } = await uploadFile('blog-inline', file);

                // Insert into editor
                const quill = quillRef.current.getEditor();
                const range = quill.getSelection(true);
                quill.insertEmbed(range.index, 'image', url);
                quill.setSelection(range.index + 1);

            } catch (err) {
                console.error('Upload failed:', err);
                toast(friendlyError(err), 'error');
            } finally {
                setUploading(false);
            }
        };
    };

    // Quill formatting modules
    const modules = useMemo(() => ({
        toolbar: {
            container: [
                [{ 'header': [1, 2, 3, false] }],
                ['bold', 'italic', 'underline', 'strike'],
                [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                ['blockquote', 'code-block'],
                ['link', 'image'],
                ['clean']
            ],
            handlers: {
                image: imageHandler
            }
        }
    }), []);

    return (
        <div className="bg-white text-black rounded-lg overflow-hidden relative">
            {uploading && (
                <div className="absolute inset-0 bg-white/50 z-10 flex items-center justify-center">
                    <div className="flex items-center gap-2 bg-black/80 text-neon-green px-4 py-2 rounded-lg font-mono text-sm shadow-xl">
                        <FaSpinner className="animate-spin" /> Uploading Image...
                    </div>
                </div>
            )}
            <ReactQuill
                ref={quillRef}
                theme="snow"
                value={content}
                onChange={(value, _delta, source) => { if (source === 'user') setContent(value); }}
                modules={modules}
                className="admin-editor admin-editor-tall"
                placeholder="Write your post here..."
            />
        </div>
    );
}
