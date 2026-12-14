using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using FluentValidation;

namespace Amoretto.Application.Validators;

public class RegisterConsumerRequestValidator : AbstractValidator<RegisterConsumerRequest>
{
    public RegisterConsumerRequestValidator()
    {
        RuleFor(x => x.Username).NotEmpty().Length(3, 50)
            .Matches("^[a-zA-Z0-9._-]+$").WithMessage("Username can only contain letters, numbers, dots, dashes and underscores.");
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Email).EmailAddress().MaximumLength(256).When(x => !string.IsNullOrWhiteSpace(x.Email));
        RuleFor(x => x.PhoneNumber).NotEmpty().MaximumLength(20).Matches(@"^\+?[0-9 ]{9,20}$").WithMessage("Enter a valid phone number.");
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8)
            .Matches("[A-Za-z]").WithMessage("Password must contain a letter.")
            .Matches("[0-9]").WithMessage("Password must contain a number.");
    }
}

public class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Login).NotEmpty().MaximumLength(256);
        RuleFor(x => x.Password).NotEmpty();
    }
}

public class CategoryRequestValidator : AbstractValidator<CategoryRequest>
{
    public CategoryRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(50);
        RuleFor(x => x.SortOrder).GreaterThanOrEqualTo(0);
    }
}

public class PastryRequestValidator : AbstractValidator<PastryRequest>
{
    public PastryRequestValidator()
    {
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.Price).GreaterThanOrEqualTo(0).LessThan(1_000_000_000);
        RuleFor(x => x.ImageUrl).MaximumLength(300);
    }
}

public class PlaceOrderRequestValidator : AbstractValidator<PlaceOrderRequest>
{
    public PlaceOrderRequestValidator()
    {
        RuleFor(x => x.RecipientName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.RecipientPhone).NotEmpty().Matches(@"^\+?[0-9 ]{9,20}$").WithMessage("Enter a valid phone number.");
        RuleFor(x => x.DeliveryAddress).NotEmpty().MaximumLength(300);
        RuleFor(x => x.District).MaximumLength(50);
        RuleFor(x => x.DeliveryTimeSlot).MaximumLength(20);
        RuleFor(x => x.Note).MaximumLength(500);
        RuleFor(x => x.PaymentMethod).IsInEnum();
        RuleFor(x => x.Items).NotEmpty().WithMessage("Add at least one item.");
        RuleForEach(x => x.Items).ChildRules(item =>
        {
            item.RuleFor(i => i.PastryId).NotEmpty();
            item.RuleFor(i => i.Quantity).InclusiveBetween(1, 50);
            item.RuleFor(i => i.CakeMessage).MaximumLength(100);
        });
    }
}

public class CustomOrderRequestValidator : AbstractValidator<CustomOrderRequest>
{
    public CustomOrderRequestValidator()
    {
        RuleFor(x => x.RecipientName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.RecipientPhone).NotEmpty().Matches(@"^\+?[0-9 ]{9,20}$").WithMessage("Enter a valid phone number.");
        RuleFor(x => x.DeliveryAddress).NotEmpty().MaximumLength(300);
        RuleFor(x => x.District).MaximumLength(50);
        RuleFor(x => x.DeliveryTimeSlot).MaximumLength(20);
        RuleFor(x => x.Description).NotEmpty().WithMessage("Describe the cake you'd like.")
            .MaximumLength(1000).WithMessage("Please keep the description under 1000 characters.");
        RuleFor(x => x.RequestImageUrl)
            .MaximumLength(500)
            .Matches(@"^https?://[^/\s?#]+(/[^\s?#]*)?/uploads/" + ImageUploadService.CustomRequestFolder + @"/[0-9a-f]{32}\.(jpg|png|webp)$")
            .WithMessage("Please upload the photo again.")
            .When(x => !string.IsNullOrEmpty(x.RequestImageUrl));
        RuleFor(x => x.Note).MaximumLength(500);
        RuleFor(x => x.PaymentMethod).IsInEnum();
    }
}

public class OrderSearchQueryValidator : AbstractValidator<OrderSearchQuery>
{
    public OrderSearchQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public class OrderLookupRequestValidator : AbstractValidator<OrderLookupRequest>
{
    public OrderLookupRequestValidator()
    {
        RuleFor(x => x.PhoneNumber).NotEmpty().Matches(@"^\+?[0-9 ]{9,20}$").WithMessage("Enter a valid phone number.");
    }
}
