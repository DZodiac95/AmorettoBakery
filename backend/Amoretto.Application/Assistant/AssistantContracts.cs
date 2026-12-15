using Amoretto.Application.Dtos;
using FluentValidation;

namespace Amoretto.Application.Assistant;

/// <summary>One line of the chat, as the website shows it. Role is "user" or "assistant".</summary>
public record AssistantChatMessage(string Role, string Content);

/// <summary>The visible conversation so far; the last message is the customer's new question.</summary>
public record AssistantChatRequest(IReadOnlyList<AssistantChatMessage> Messages);

/// <summary>
/// The assistant's reply. OrderDraft is set when the assistant prepared an order: the website shows it as a
/// summary card, and the order is only placed when the customer presses Place order there. CakePreview is set
/// when the assistant drew a custom cake; the customer can send it with a custom cake request.
/// </summary>
public record AssistantChatResponse(string Reply, OrderPreview? OrderDraft = null, CakePreview? CakePreview = null);

public interface IAssistantService
{
    /// <param name="clientKey">Identifies the device (its IP address), for the picture allowance.</param>
    Task<AssistantChatResponse> ChatAsync(AssistantChatRequest request, string clientKey, CancellationToken ct = default);
}

/// <summary>The assistant isn't set up (no API key) or Claude can't be reached right now.</summary>
public class AssistantUnavailableException(string message, Exception? inner = null) : Exception(message, inner);

public class AssistantChatRequestValidator : AbstractValidator<AssistantChatRequest>
{
    public const int MaxMessages = 20;
    public const int MaxMessageLength = 1000;

    public AssistantChatRequestValidator()
    {
        RuleFor(x => x.Messages).NotEmpty().WithMessage("Type a question first.")
            .Must(m => m.Count <= MaxMessages).WithMessage("This chat is too long. Please start a new one.")
            .Must(StartAndEndWithUser).WithMessage("The chat must start and end with your message.")
            .Must(Alternate).WithMessage("Messages must alternate between you and the assistant.");
        RuleForEach(x => x.Messages).ChildRules(m =>
        {
            m.RuleFor(x => x.Role).Must(r => r is "user" or "assistant").WithMessage("Unknown message role.");
            m.RuleFor(x => x.Content).NotEmpty().WithMessage("Type a question first.")
                .MaximumLength(MaxMessageLength).WithMessage($"Please keep each message under {MaxMessageLength} characters.");
        });
    }

    private static bool StartAndEndWithUser(IReadOnlyList<AssistantChatMessage> m) =>
        m.Count == 0 || (m[0].Role == "user" && m[^1].Role == "user");

    private static bool Alternate(IReadOnlyList<AssistantChatMessage> m)
    {
        for (var i = 1; i < m.Count; i++)
            if (m[i].Role == m[i - 1].Role) return false;
        return true;
    }
}
