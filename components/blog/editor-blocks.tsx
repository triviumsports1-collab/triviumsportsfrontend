"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useId, type ReactNode } from "react";
import { useEditorTools } from "@/components/blog/editor-context";
import { MediaImage } from "@/components/blog/media-image";
import { areaClass, inputClass, labelClass, outlineButton, squareButton } from "@/components/blog/ui";
import { moved } from "@/lib/blog/order";

type Picture = { mediaId: string; alt: string; caption: string };
type Question = { question: string; answer: string };

function Block({ title, props, children }: { title: string; props: ReactNodeViewProps; children: ReactNode }) {
  return (
    <NodeViewWrapper
      contentEditable={false}
      role="group"
      aria-label={title}
      className={`my-5 rounded-2xl border bg-white p-4 text-base leading-normal ${props.selected ? "border-brand-deep" : "border-line"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">{title}</p>
        {props.editor.isEditable ? (
          <button type="button" className={outlineButton} aria-label={`Remove block: ${title}`} onClick={() => props.deleteNode()}>
            Remove
          </button>
        ) : null}
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </NodeViewWrapper>
  );
}

function PictureFields({
  picture,
  disabled,
  onChange,
}: {
  picture: Picture;
  disabled: boolean;
  onChange: (patch: Partial<Picture>) => void;
}) {
  const ids = useId();
  const media = useEditorTools().picture(picture.mediaId);
  return (
    <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
      {media ? (
        <MediaImage picture={media} alt={picture.alt} className="max-h-48 w-full rounded-xl bg-canvas object-contain" />
      ) : (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-ink">
          This picture is no longer in the library. Choose another one.
        </p>
      )}
      <div className="space-y-2">
        <label htmlFor={`${ids}-alt`} className={labelClass}>
          Description
        </label>
        <input
          id={`${ids}-alt`}
          value={picture.alt}
          disabled={disabled}
          maxLength={255}
          placeholder="What the picture shows"
          onChange={(event) => onChange({ alt: event.target.value })}
          className={inputClass}
        />
        <label htmlFor={`${ids}-caption`} className={labelClass}>
          Caption (optional)
        </label>
        <input
          id={`${ids}-caption`}
          value={picture.caption}
          disabled={disabled}
          maxLength={500}
          onChange={(event) => onChange({ caption: event.target.value })}
          className={inputClass}
        />
      </div>
    </div>
  );
}

export function ImageView(props: ReactNodeViewProps) {
  const tools = useEditorTools();
  const disabled = !props.editor.isEditable;
  return (
    <Block title="Picture" props={props}>
      <PictureFields picture={props.node.attrs as Picture} disabled={disabled} onChange={(patch) => props.updateAttributes(patch)} />
      {disabled ? null : (
        <button
          type="button"
          className={outlineButton}
          onClick={() =>
            tools.choose({
              title: "Choose a picture",
              multiple: false,
              onPick: ([item]) => {
                if (item) {
                  props.updateAttributes({ mediaId: item.id, alt: item.alt ?? "", caption: item.caption ?? "" });
                }
              },
            })
          }
        >
          Change picture
        </button>
      )}
    </Block>
  );
}

function MoveButtons({
  index,
  count,
  what,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  what: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-1">
      <button type="button" className={squareButton} disabled={index === 0} aria-label={`Move ${what} up`} onClick={() => onMove(index - 1)}>
        <span aria-hidden="true">↑</span>
      </button>
      <button
        type="button"
        className={squareButton}
        disabled={index === count - 1}
        aria-label={`Move ${what} down`}
        onClick={() => onMove(index + 1)}
      >
        <span aria-hidden="true">↓</span>
      </button>
      <button type="button" className={squareButton} aria-label={`Remove ${what}`} onClick={onRemove}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

function reordered<T>(list: T[], from: number, to: number): T[] {
  return moved(list.map((_, index) => String(index)), String(from), to).map((index) => list[Number(index)]);
}

export function GalleryView(props: ReactNodeViewProps) {
  const tools = useEditorTools();
  const disabled = !props.editor.isEditable;
  const images = props.node.attrs.images as Picture[];
  const save = (next: Picture[]) => (next.length === 0 ? props.deleteNode() : props.updateAttributes({ images: next }));
  return (
    <Block title="Picture gallery" props={props}>
      <ol className="list-none space-y-4 p-0">
        {images.map((picture, index) => (
          <li key={`${picture.mediaId}-${index}`} className="space-y-2 rounded-xl border border-line p-3">
            {disabled ? null : (
              <MoveButtons
                index={index}
                count={images.length}
                what={`picture ${index + 1}`}
                onMove={(to) => save(reordered(images, index, to))}
                onRemove={() => save(images.filter((_, other) => other !== index))}
              />
            )}
            <PictureFields
              picture={picture}
              disabled={disabled}
              onChange={(patch) => save(images.map((item, other) => (other === index ? { ...item, ...patch } : item)))}
            />
          </li>
        ))}
      </ol>
      {disabled || images.length >= 30 ? null : (
        <button
          type="button"
          className={outlineButton}
          onClick={() =>
            tools.choose({
              title: "Add pictures",
              multiple: true,
              onPick: (items) =>
                save(
                  [...images, ...items.map((item) => ({ mediaId: item.id, alt: item.alt ?? "", caption: item.caption ?? "" }))].slice(0, 30),
                ),
            })
          }
        >
          Add pictures
        </button>
      )}
    </Block>
  );
}

export function FaqView(props: ReactNodeViewProps) {
  const ids = useId();
  const disabled = !props.editor.isEditable;
  const items = props.node.attrs.items as Question[];
  const save = (next: Question[]) => (next.length === 0 ? props.deleteNode() : props.updateAttributes({ items: next }));
  const edit = (index: number, patch: Partial<Question>) =>
    save(items.map((item, other) => (other === index ? { ...item, ...patch } : item)));
  return (
    <Block title="Questions and answers" props={props}>
      <ol className="list-none space-y-4 p-0">
        {items.map((item, index) => (
          <li key={index} className="space-y-2 rounded-xl border border-line p-3">
            {disabled ? null : (
              <MoveButtons
                index={index}
                count={items.length}
                what={`question ${index + 1}`}
                onMove={(to) => save(reordered(items, index, to))}
                onRemove={() => save(items.filter((_, other) => other !== index))}
              />
            )}
            <label htmlFor={`${ids}-q${index}`} className={labelClass}>
              Question {index + 1}
            </label>
            <input
              id={`${ids}-q${index}`}
              value={item.question}
              disabled={disabled}
              maxLength={300}
              onChange={(event) => edit(index, { question: event.target.value })}
              className={inputClass}
            />
            <label htmlFor={`${ids}-a${index}`} className={labelClass}>
              Answer {index + 1}
            </label>
            <textarea
              id={`${ids}-a${index}`}
              rows={3}
              value={item.answer}
              disabled={disabled}
              maxLength={3000}
              onChange={(event) => edit(index, { answer: event.target.value })}
              className={areaClass}
            />
          </li>
        ))}
      </ol>
      <p className="text-sm text-ink-muted">A question is saved once it has an answer.</p>
      {disabled || items.length >= 30 ? null : (
        <button type="button" className={outlineButton} onClick={() => save([...items, { question: "", answer: "" }])}>
          Add a question
        </button>
      )}
    </Block>
  );
}
