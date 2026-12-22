"use client";

import { useActionState, useEffect, useRef } from "react";
import { createInquiryAction } from "@/lib/actions/buyer-actions";
import { FormMessage, SubmitButton, initialActionState, keepInput } from "@/components/form";
import { Input, Label, Textarea } from "@/components/ui";

export function InquiryForm() {
  const [state, action] = useActionState(createInquiryAction, initialActionState);
  const title = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state.ok) title.current!.value = content.current!.value = "";
  }, [state]);
  return (
    <form action={action} ref={keepInput} className="space-y-3 rounded-2xl border border-gray-100 bg-white p-5">
      <div><Label htmlFor="inquiry-title">제목</Label><Input ref={title} id="inquiry-title" name="title" maxLength={100} required /></div>
      <div><Label htmlFor="inquiry-content">문의 내용</Label><Textarea ref={content} id="inquiry-content" name="content" rows={4} maxLength={2000} required /></div>
      <FormMessage state={state} />
      <SubmitButton>문의 보내기</SubmitButton>
    </form>
  );
}
