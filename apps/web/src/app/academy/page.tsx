'use client';

import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

interface Course {
  id: string;
  title: string;
  summary: string;
  level: string;
  lessons: Array<{
    id: string;
    title: string;
    contentMd: string;
    quizData?: {
      questions: Array<{ id: string; question: string; options: string[]; correctIndex: number }>;
    } | null;
  }>;
}

export default function AcademyPage() {
  const { user } = useAuth();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<{ score: number; maxScore: number; passed: boolean; badgeTitle?: string } | null>(null);

  const { data: courses } = useQuery({
    queryKey: ['learning-courses'],
    queryFn: () => apiFetch<Course[]>('/ecosystem/courses', { skipAuth: true }),
  });

  const submitMut = useMutation({
    mutationFn: (courseId: string) =>
      apiFetch<typeof result>(`/ecosystem/courses/${courseId}/quiz-attempt`, {
        method: 'POST',
        body: JSON.stringify({ answers: [answers[0] ?? -1, answers[1] ?? -1] }),
      }),
    onSuccess: (res) => {
      setResult(res);
      toast[res?.passed ? 'success' : 'info'](`Quiz score: ${res?.score}/${res?.maxScore}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">Tender Learning Academy</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Educational guides on Indian procurement procedures, NITs, EMD, and compliance. Specific rules always depend on the issuing authority.
        </p>

        <div className="mt-6 space-y-6">
          {(courses ?? []).map((course) => (
            <Card key={course.id}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{course.title}</h2>
                <Badge tone="blue">{course.level}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{course.summary}</p>

              {course.lessons.map((lesson) => (
                <div key={lesson.id} className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h3 className="text-base font-semibold">{lesson.title}</h3>
                  <div className="whitespace-pre-line rounded-lg bg-slate-50 p-4 text-xs leading-relaxed dark:bg-slate-900">
                    {lesson.contentMd}
                  </div>

                  {lesson.quizData?.questions && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold">Knowledge Check Quiz</h4>
                      {lesson.quizData.questions.map((q, qIdx) => (
                        <div key={q.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                          <div className="font-medium">{qIdx + 1}. {q.question}</div>
                          <div className="mt-2 space-y-1">
                            {q.options.map((opt, oIdx) => (
                              <label key={opt} className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name={`q-${qIdx}`}
                                  checked={answers[qIdx] === oIdx}
                                  onChange={() => setAnswers({ ...answers, [qIdx]: oIdx })}
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                      {user ? (
                        <Button size="sm" onClick={() => submitMut.mutate(course.id)}>
                          Submit Quiz
                        </Button>
                      ) : (
                        <p className="text-xs text-slate-500">Sign in to save quiz progress and earn completion badges.</p>
                      )}
                      {result && (
                        <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-800 dark:bg-green-950/30 dark:text-green-300">
                          <Award className="h-4 w-4" />
                          <span>
                            Score: {result.score}/{result.maxScore} — {result.badgeTitle || 'Try again to earn badge'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
