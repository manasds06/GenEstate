"use client";

import { useEffect, useRef } from "react";

export default function ConfirmDialog({ title, body, confirm, onConfirm, onCancel }: {
    title: string;
    body: string;
    confirm: string;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => ref.current?.showModal(), []);
    return (
        <dialog ref={ref} onClose={onCancel} aria-labelledby="confirm-title"
            className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl bg-surface p-6 text-ink backdrop:bg-ink/50">
            <h2 id="confirm-title" className="text-xl">{title}</h2>
            <p className="mt-2 text-soft">{body}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" className="btn btn-plain" autoFocus onClick={() => ref.current?.close()}>Keep it</button>
                <button type="button" className="btn btn-danger" onClick={onConfirm}>{confirm}</button>
            </div>
        </dialog>
    );
}
