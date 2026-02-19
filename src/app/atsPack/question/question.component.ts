import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormArray, FormGroup, Validators } from '@angular/forms';
import { TestService } from '../../servicesFiles/atspack/test.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

@Component({
  selector: 'app-question',
  standalone: false,
  templateUrl: './question.component.html',
  styleUrl: './question.component.scss'
})
export class QuestionComponent implements OnInit {
  questionForm: FormGroup;
  generatedQuestions: any[] = [];
  loading = false;

  answerForm: FormGroup;
  evaluationResults: any[] = [];
  submitting = false;
  questionMessages: any = {};

  constructor(
    private fb: FormBuilder,
    private testService: TestService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    this.questionForm = this.fb.group({
      job_description: ['', Validators.required],
      noq: ['', [Validators.required, Validators.pattern('^[0-9]+$')]],
      difficulty: ['Medium', Validators.required]
    });
    this.answerForm = this.fb.group({
      qna_list: this.fb.array([
        this.createQnA()
      ])
    });
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.questionMessages = messages.question || {};
    });
  }

  createQnA(): FormGroup {
    return this.fb.group({
      question: ['', Validators.required],
      user_answer: ['', Validators.required]
    });
  }

  get qnaList(): FormArray {
    return this.answerForm.get('qna_list') as FormArray;
  }

  addQnA(): void {
    this.qnaList.push(this.createQnA());
  }

  removeQnA(index: number): void {
    if (this.qnaList.length > 1) {
      this.qnaList.removeAt(index);
    }
  }

  onSubmit(): void {
    if (this.questionForm.invalid) return;

    this.loading = true;
    this.generatedQuestions = [];

    this.testService.generateQuestions(this.questionForm.value).subscribe({
      next: (res) => {
        this.generatedQuestions = res.questions || res;
        this.loading = false;

        // 👇 Dynamically set qna_list based on generated questions
        const qnaFormGroups = this.generatedQuestions.map((question: string) =>
          this.fb.group({
            question: [question],
            user_answer: [''] // Empty initially
          })
        );

        this.answerForm.setControl('qna_list', this.fb.array(qnaFormGroups));
      },
      error: (err) => {
        console.error('Error generating questions:', err);
        this.toastr.error(this.questionMessages.generation_failure || 'Failed to generate questions. Try again.');
        this.loading = false;
      }
    });
  }


  submitAnswers(): void {
    if (this.answerForm.invalid) return;

    this.submitting = true;
    this.evaluationResults = [];

    this.testService.evaluateAnswers({ qna_list: this.qnaList.value }).subscribe({
      next: (res) => {
        this.evaluationResults = res.results || res; // Adjust if API structure differs
        this.submitting = false;
      },
      error: (err) => {
        console.error('Evaluation failed:', err);
        this.toastr.error(this.questionMessages.evaluation_failure || 'Failed to evaluate answers.');
        this.submitting = false;
      }
    });
  }
}
