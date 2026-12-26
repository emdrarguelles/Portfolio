import type { Question } from "@/lib/questions";
import styles from "./Questions.module.css";

// <details> opens and closes by itself in every browser: no JavaScript needed.
// They share one name, so opening a question closes the one before it.
// Two columns on a laptop; a phone shows them as one list, in the same order.
export function Questions({ questions }: { questions: Question[] }) {
  const half = Math.ceil(questions.length / 2);
  const columns = [questions.slice(0, half), questions.slice(half)];

  return (
    <section id="questions" className={`bubbles ${styles.section}`}>
      <div className={`container ${styles.layout}`}>
        <h2>Questions people ask</h2>
        <div className={styles.columns}>
          {columns.map((column) => (
            <div key={column[0].question}>
              {column.map((item) => (
                <details key={item.question} name="questions" className={styles.item}>
                  <summary>
                    <h3>{item.question}</h3>
                  </summary>
                  <p>{item.answer}</p>
                  {item.tip && <p className={styles.tip}>{item.tip}</p>}
                </details>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
