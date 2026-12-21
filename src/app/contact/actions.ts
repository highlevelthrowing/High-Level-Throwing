"use server";

const KLAVIYO_COMPANY_ID = "QP3GE9";

export type ContactState = {
  status: "idle" | "sent" | "error";
  message?: string;
};

function clean(value: FormDataEntryValue | null, max = 2000): string {
  return String(value ?? "").trim().slice(0, max);
}

/** Website Signups — single opt-in, so a ticked box subscribes immediately. */
const KLAVIYO_LIST = "TJMGe7";

/**
 * Klaviyo answers 2xx on success and a JSON:API error document otherwise, so
 * awaiting the fetch without reading the status treats a rejection exactly like
 * an acceptance — the enquiry looks captured and is not. Log loudly instead,
 * carrying enough to re-enter the person by hand, but never fail the visitor's
 * submission over it: the enquiry still reaches Austin by email.
 */
async function postToKlaviyo(path: string, body: unknown, email: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://a.klaviyo.com/client/${path}/?company_id=${KLAVIYO_COMPANY_ID}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", revision: "2024-10-15" },
        body: JSON.stringify(body),
      }
    );
    if (res.ok) return true;
    const detail = await res.text().catch(() => "");
    console.error(
      `klaviyo-contact: ${path} rejected ${res.status} for ${email} — ${detail.slice(0, 300)}`
    );
    return false;
  } catch (err) {
    console.error(`klaviyo-contact: ${path} threw for ${email} —`, err);
    return false;
  }
}

/**
 * Records the enquiry on the Klaviyo profile so it is captured even if the mail
 * provider is not configured yet.
 *
 * Subscribing is deliberately separate and deliberately opt-in. Writing in with
 * a question is not consent to marketing, so the profile is created either way
 * but the list is joined only when the visitor ticks the box — which is also
 * what keeps the consent record defensible for the UK customers on this list.
 */
async function recordInKlaviyo(fields: {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  comment: string;
  optIn: boolean;
}): Promise<boolean> {
  const profile = {
    data: {
      type: "profile",
      attributes: {
        email: fields.email,
        first_name: fields.firstName || undefined,
        last_name: fields.lastName || undefined,
        phone_number: fields.phone || undefined,
      },
    },
  };

  const recorded = await postToKlaviyo(
    "events",
    {
      data: {
        type: "event",
        attributes: {
          metric: { data: { type: "metric", attributes: { name: "Contact Form Submitted" } } },
          properties: {
            // email is duplicated here deliberately. Klaviyo keeps it on the
            // related profile, not on the event, so anything reading the event
            // alone -- the enquiry watchdog, an export -- cannot tell who wrote
            // in without a second lookup it may silently skip.
            email: fields.email,
            first_name: fields.firstName,
            last_name: fields.lastName,
            phone: fields.phone,
            comment: fields.comment,
            email_opt_in: fields.optIn,
          },
          profile,
        },
      },
    },
    fields.email
  );

  if (!fields.optIn) return recorded;

  const subscribed = await postToKlaviyo(
    "subscriptions",
    {
      data: {
        type: "subscription",
        attributes: { custom_source: "Contact form opt-in", profile },
      },
      relationships: { list: { data: { type: "list", id: KLAVIYO_LIST } } },
    },
    fields.email
  );

  if (!subscribed) {
    console.error(
      `klaviyo-contact: OPT-IN NOT SUBSCRIBED email=${fields.email} list=${KLAVIYO_LIST}`
    );
  }

  return recorded;
}

/**
 * Raises the enquiry as an event on Austin's OWN profile, so a Klaviyo flow can
 * email it to him.
 *
 * This exists because the browser's FormSubmit hop cannot be trusted: it
 * answers `success: "true"` and delivers nothing, which is exactly how 51
 * enquiries between 2 and 20 December were recorded in Klaviyo and never
 * reached anybody. A channel that reports success it has not achieved is worse
 * than no channel, because nobody goes looking.
 *
 * Klaviyo flows send to the profile they are triggered on, so the enquirer's
 * details ride along as event properties rather than as the profile itself.
 * Deliverability here is already proven -- this domain's DKIM is set up and
 * Klaviyo mail from it arrives.
 */
const ALERT_TO = "austin@highlevelthrowing.com";

async function alertAustin(fields: {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  comment: string;
}): Promise<boolean> {
  const name = [fields.firstName, fields.lastName].filter(Boolean).join(" ") || "Website visitor";
  return postToKlaviyo(
    "events",
    {
      data: {
        type: "event",
        attributes: {
          metric: {
            data: { type: "metric", attributes: { name: "Contact Enquiry - Internal Alert" } },
          },
          properties: {
            enquirer_name: name,
            enquirer_email: fields.email,
            enquirer_phone: fields.phone || "(not given)",
            enquiry_message: fields.comment || "(no message)",
            received_at: new Date().toISOString(),
          },
          profile: { data: { type: "profile", attributes: { email: ALERT_TO } } },
        },
      },
    },
    ALERT_TO
  );
}

export async function submitContact(
  _prev: ContactState,
  formData: FormData
): Promise<ContactState> {
  // Bots fill every field they find; a real person leaves this one empty.
  if (clean(formData.get("company"))) return { status: "sent" };

  const fields = {
    email: clean(formData.get("email"), 200),
    firstName: clean(formData.get("firstName"), 100),
    lastName: clean(formData.get("lastName"), 100),
    phone: clean(formData.get("phone"), 50),
    comment: clean(formData.get("comment")),
    // An unchecked box sends nothing at all, so presence is the consent.
    optIn: formData.get("emailOptIn") != null,
  };

  if (!fields.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.email)) {
    return { status: "error", message: "Please enter a valid email address so we can reply." };
  }

  // Both are attempted; either one landing means the enquiry is retrievable.
  const [recorded, alerted] = await Promise.all([recordInKlaviyo(fields), alertAustin(fields)]);

  if (!recorded && !alerted) {
    // Nothing captured it. Saying "sent" here is how an enquiry disappears, so
    // say so instead and give them an address that does not depend on us.
    console.error(
      `contact: ENQUIRY NOT CAPTURED email=${fields.email} name=${fields.firstName} ${fields.lastName} ` +
        `phone=${fields.phone} comment=${fields.comment.slice(0, 500)}`
    );
    return {
      status: "error",
      message:
        "Something went wrong sending that. Please email austin@highlevelthrowing.com directly — " +
        "we don't want to lose your message.",
    };
  }

  if (!alerted) {
    console.error(`contact: internal alert failed, enquiry only in Klaviyo events — ${fields.email}`);
  }

  // The notification email is sent from the browser too — FormSubmit rejects
  // calls without a real Origin — but it is no longer the only path.
  return { status: "sent" };
}
