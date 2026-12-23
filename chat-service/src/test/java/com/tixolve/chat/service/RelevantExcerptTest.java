package com.tixolve.chat.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RelevantExcerptTest {

    private static final String PASSAGE = """
        Employee Handbook. 1. SUPPORT TICKETS. All internal support requests must go through the platform.
        Tickets are reviewed within one business day. Urgent tickets are paged to the on-call engineer immediately.
        2. PRODUCT CODE TIX-4400. The TIX-4400 sensor array ships with a 24-month warranty. Warranty claims require
        the original purchase order number. 3. REFUNDS. Refunds are processed within 10 working days of approval.
        4. OFFICE HOURS. The office is open from nine to six on working days, and closed on public holidays.""";

    @Test
    void showsThePartThatAnswersTheQuestion() {
        String excerpt = ChatService.relevantExcerpt(
            PASSAGE, "What is the warranty period for the TIX-4400, and how do I claim?", 200);

        assertThat(excerpt).contains("24-month warranty").startsWith("…");
        assertThat(excerpt.length()).isLessThanOrEqualTo(201);
    }

    @Test
    void findsAnAnswerAtTheEndOfThePassage() {
        assertThat(ChatService.relevantExcerpt(PASSAGE, "When is the office closed for holidays?", 200))
            .contains("public holidays");
    }

    @Test
    void startsAtTheBeginningWhenNothingMatches() {
        assertThat(ChatService.relevantExcerpt(PASSAGE, "xyzzy", 120)).startsWith("Employee Handbook");
    }

    @Test
    void returnsShortTextUnchanged() {
        assertThat(ChatService.relevantExcerpt("Short  text.", "anything", 200)).isEqualTo("Short text.");
    }
}
